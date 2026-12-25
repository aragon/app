# Analytics events

The app uses [Plausible Analytics](https://plausible.io) through the shared `analyticsUtils` pipeline and the typed `plausibleAnalyticsUtils` product-event facade. In OCC every event is also written to our own Postgres database, the events store.

## Two sinks

`analyticsUtils.trackEvent(event, props, privateProps)` sends each event to two destinations, each switched on by its own setting, so one can run without the other:

| | Plausible | Events store |
| --- | --- | --- |
| Switch | `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` set | `NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED=true` (only `config/.env.occ`) and `NEXT_SECRET_ANALYTICS_DATABASE_URL` set |
| Endpoint | `POST /api/analytics`, a route of the app that forwards to plausible.io | `POST /api/activity`, a route of the app |
| `props` | yes | yes, as `props jsonb` |
| `privateProps` (`targetNetwork`, `targetAddress`, `safeTxHash`, `transactionHash`, `targetWorkspaceId`) | never | yes, as columns |
| Context: wallet, workspace, selected account | never | yes, as columns |
| Page URL and referrer | from Plausible's own tracker, cut to origin and path, with addresses and hashes masked on account pages; the URL keeps the attribution parameters (below) | yes, as columns: the path with its query, the full referrer |
| Visitor | anonymous, reset daily | the `__Host-app_vid` cookie, kept 400 days, stored as `visitor_id` |
| Store-only events (`analyticsStoreEvents`) | never; Plausible records its own pageviews | `page_view` on each pathname change, `wallet_connect` when a wallet connects or changes, `app_resume` when the tab becomes visible after 30 minutes without events, all sent by `AnalyticsContextSync`, mounted only where the events store is on |

Plausible resets its visitor ids daily, so retention, first visit to signing, new signing wallets or a second signer of a Safe cannot be computed there. The events store keeps a persistent visitor id, the wallet, the workspace and the account acted on, and an analyst queries it with SQL.

The rule for `props` does not change: they reach Plausible, so they never carry addresses, hashes or anything listed under [Runtime pipeline](#runtime-pipeline). As a safety net `plausibleAnalyticsUtils` drops any prop value containing `0x` followed by 40 or more hex characters. Identifiers that the analysis needs go in `privateProps`, which only the events store receives:

```ts
plausibleAnalyticsUtils.track(
    'safe_transaction_sign_success',
    { network, confirmations, confirmationsRequired },
    { targetNetwork: network, targetAddress: safeAddress, safeTxHash },
);
```

Every Plausible event also carries the page URL and the referrer, set by the tracker. `/api/analytics` cuts both before they leave: it keeps origin and path and drops the fragment and the query. In the path of an account page (`/account/…`) it replaces each `0x` followed by 40 or more hex characters with `0x_`; a DAO page (`/dao/…`) keeps its address, as Plausible reports pages per DAO. From the query of the URL it keeps only the attribution parameters Plausible reads (`ref`, `source`, `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`), unless their value holds such a hex value. A Safe to-do at `/account/ethereum-mainnet/0x…/transactions?safetx=0x…&ws=…` reaches Plausible as `/account/ethereum-mainnet/0x_/transactions`. Other identifiers in a path stay, such as the workspace UUID of `/workspace/<id>/settings`. A referrer that is not a URL with a host is sent as null.

### Context

Every event to the events store carries the context, so the existing `wizard_*` and `transaction_*` events get it too:

- `walletAddress` (lower case) and `walletChainId`: set by `AnalyticsContextSync` (`modules/application/components`, mounted in `Providers` where the events store is on) from `useWalletAccount` and `useWalletConnected`;
- `workspaceId` and `selectedAccount` (the `scope` URL parameter, `{network}-{address}`): set by `WorkspaceGate` while it is mounted, cleared when it unmounts, so pages outside a workspace have none;
- `path` (path and query) and `referrer` (`document.referrer`): read when the event happens.

On a workspace page the first events already carry the workspace: `page_view` and the events a page sends as it opens (`wizard_start`, the first `wizard_step`). `WorkspaceGate` sets the workspace before the page below sends anything. On a URL that names no workspace, the default workspace is read first; meanwhile the events store holds the events (`analyticsUtils.holdStoreEvents`) and sends them once the workspace is known, each with its own `eventId`, `clientTime` and `path` and the context of that moment. If the default workspace cannot be read, they are sent without one. A demo workspace (`ws=aragon-demo`) mounts the gate only once its session registry is installed, so `LayoutWorkspaceContent` holds the events until then and the gate sends them. Plausible events are never held.

On a cold load the wallet reconnects later, so the first `page_view` usually has no wallet; the `wallet_connect` that follows links the visitor to it.

`wallet_connect` is sent once the context holds the wallet: when a wallet becomes connected (the automatic reconnect on load included, so every visit with a wallet has one) and when it changes to another address. A change of chain alone, a disconnect and a re-render (StrictMode included) send nothing; a disconnect followed by a connect sends it again.

`app_resume` is sent when the tab becomes visible again (`visibilitychange`) and the last event sent to the events store is more than 30 minutes old (`analyticsUtils.trackResume`, which alone knows when it last sent). A tab kept open and used again the next day without navigating would otherwise leave no row, and retention would undercount the heaviest users.

`workspace_id` is the workspace the event is about: `targetWorkspaceId` when the event sends one (a workspace just created, another workspace an account is added to), else the workspace of the page.

### Transport

The client posts one JSON body per event with `fetch` and `keepalive: true`, so it survives navigation. It never throws and does not retry. `eventId` is a random UUID per event; `appVersion` is the version inlined in the bundle (`process.env.version`), so after a deploy the rows of tabs still running the older bundle say so:

```json
{
    "eventId": "0f9e8d7c-6b5a-4f3e-8d2c-1b0a9f8e7d6c",
    "event": "safe_transaction_sign_success",
    "props": { "network": "ethereum-mainnet" },
    "privateProps": { "targetNetwork": "ethereum-mainnet", "targetAddress": "0x…", "safeTxHash": "0x…" },
    "clientTime": "2026-12-08T10:00:00.000Z",
    "appVersion": "1.50.0",
    "context": {
        "walletAddress": "0x…",
        "walletChainId": 1,
        "workspaceId": "…",
        "selectedAccount": "ethereum-mainnet-0x…",
        "path": "/dashboard?ws=…",
        "referrer": ""
    }
}
```

The path `/api/activity` is chosen because EasyPrivacy blocks `/api/events`, `/api/track` and `/api/collect`. The Vercel BotID challenge is attached to it like to every POST (`instrumentation-client.ts`).

`POST /api/activity` (`modules/application/utils/activityUtils`):

- answers 204 and does nothing when the database URL is unset or the switch is off (the secret lives in the vault production shares with OCC, the switch keeps production inert);
- checks BotID (`botIdUtils.check`, source `activity`): a request without the challenge gets 403; a failed challenge is let through and stored with `automated` set, a failed check is let through as is, as for the RPC relay. A request that sends the `x-is-human` header with any value is a failed challenge, so the route is a public endpoint anyone can write to: it is built to be safe without a rate limit;
- reads the body only up to 16 KiB, also when it comes without a Content-Length (`requestUtils.readText`), and refuses one that is not valid UTF-8;
- validates strictly and answers 400 to anything else, without an error report: any key or string value of the body holding `\u0000` or a lone surrogate (both refused by Postgres), checked once as the JSON is parsed; `eventId` a UUID; `appVersion`, when sent, letters, digits, `.`, `+` and `-`, up to 40; `event` from `plausibleAnalyticsEventNames` or `analyticsStoreEvents`; flat `props` of at most 20 string values, keys `^[A-Za-z][A-Za-z0-9_]*$` up to 40 characters, values up to 100; addresses `0x` + 40 hex and hashes `0x` + 64 hex, stored in lower case; networks from the `Network` enum; `walletChainId` a positive 32-bit integer; `workspaceId` and `targetWorkspaceId` letters, digits, `-` and `_`, up to 64; `selectedAccount` a known network and an address; `clientTime` in UTC exactly as `toISOString` writes it (`2026-12-08T10:00:00.000Z`), a real date with a year from 2000 to 2100; `path` starting with `/` but not `//` or `/\` (another host to a browser). Path and referrer are cut to 1024 characters and the user agent to 512, not refused; a referrer that is not an http(s) URL is stored as null. Unknown keys of the body, `context` and `privateProps` are ignored and not stored (`props` stay strict), so a bundle newer than the server, during a rollback, still gets its events in. The rule: a field added to the body later is optional on the server;
- inserts one row with a parameterized query over Neon's HTTP driver, `ON CONFLICT DO NOTHING` on the unique `event_id`, so its single retry cannot store an event twice when the first attempt landed and only its answer was lost. Each attempt is aborted after 5 seconds and then fails like any other. A value Postgres refuses (SQLSTATE class `22`, data exception, or `23`, constraint violation) is not retried and not reported: it counts as `invalid`;
- reports any other second failure to Sentry as `ActivityUtils: insert failed` (`analytics_event_insert_error`) with the event name, the error class and the Postgres SQLSTATE code only, at most once a minute per server instance, and still answers 204. The driver's messages can carry the connection string (an invalid URL) or row values (Postgres errors), so they are not sent; the connection string is also registered with `monitoringUtils.registerSecret`, which redacts it from any Sentry event. `monitoringUtils.beforeSend` and `beforeSendTransaction` drop the request body of `/api/activity` (the server SDK attaches incoming bodies up to 10 KB whatever `sendDefaultPii` says) and the cookies of every request from all events and transactions. `monitoringUtils.serverTracesSampler` records no trace of `/api/activity` and `/api/analytics`, which every page calls;
- counts every request BotID lets through in the Sentry counter `analytics.store` with `outcome` `stored`, `invalid` (the 400s and the values Postgres refuses) or `insert_failed`, every failure included, so lost events show as a rate; requests BotID refuses are counted by `botid.detection`;
- fills `visitor_id` from the cookie, `user_agent` from the header, `country` from the `x-vercel-ip-country` header Vercel derives from the client IP (two upper-case letters, else null; never from the body), `app_version` from the body's `appVersion` (the server's own `version` when absent), `environment` from `NEXT_PUBLIC_ENV` and `automated` (below). The IP address is never stored.

### What a row proves

A row is what a browser claimed, not a fact. Anyone can post to `/api/activity`, so `wallet_address`, `target_address`, `safe_tx_hash`, `transaction_hash`, `workspace_id` and the `props` are unauthenticated: a row saying a wallet signed a Safe transaction proves nothing until the signature is found in the Safe transaction service (the confirmations of `safe_tx_hash`) or on chain (`transaction_hash`). Confirm signers and executions there before they count in a metric.

`path`, `referrer`, `user_agent` and `props` hold what the client sent. Escape them in anything that renders them, never use them as links, and escape them before an export to a spreadsheet: a value starting with `=`, `+`, `-` or `@` is run as a formula.

### Automated rows

`automated` is true when the request carries the `x-aragon-e2e-bypass` header of the e2e suite (`e2e/playwright.config.ts`; the smoke suite runs against OCC after every deploy), when BotID classifies it as automated and lets it through (a failed challenge), or when its user agent is headless Chrome (`HeadlessChrome/`), which loads `/` right after each deploy and passes BotID. These rows are kept so nothing real is lost; leave them out of the metrics with `WHERE NOT automated`.

### Visitor id

The `__Host-app_vid` cookie (`visitorIdUtils.getCookieName()` in `modules/application/utils/visitorIdUtils`; `app_vid` on local, where it is not Secure) holds a random UUID: HttpOnly, Secure, SameSite=None, Partitioned, Path=/, no Domain, Max-Age 400 days (SameSite=Lax and not Partitioned on local). The `__Host-` prefix makes the browser refuse the cookie unless the app's own host set it that way, so a sibling `*.aragon.org` host cannot set or fix a visitor id. SameSite=None with Partitioned (CHIPS) is for the sites allowed to embed the app (`frame-ancestors`: the Safe app and Common Ground): the browser keeps a separate cookie for each top-level site, so inside an embedding site the visitor has a separate ID per embedding site, and a page of another site cannot send the cookie of the app itself. The proxy (`src/proxy.ts`) sets it on page responses when it is missing and the switch is on; `/api/activity` sets it too when a request comes without it. It is set by the server on purpose: Safari deletes storage written by scripts after 7 days without a visit, not cookies set by a response header of the site.

Where the switch is on, both footers (`Footer` and `FooterContent` in `modules/application/components/footer`) show the line `We use a cookie for product analytics.` (`app.application.footer.analyticsNotice`).

### The database

A Neon Postgres database (`neondb`, Frankfurt), created through the Vercel Marketplace and not connected to the Vercel project: the app gets its connection string from 1Password (see [Deployment](#deployment)). It was set up by hand in the Neon SQL editor as the owner role, and a change of the schema is made the same way; nothing in the repo migrates it.

Three roles connect to it:

| Role | Used by | May | Connection string |
| --- | --- | --- | --- |
| `neondb_owner` | Whoever changes the schema | Everything | Neon console |
| `analytics_writer` | The app (`/api/activity`) | Insert into `analytics_events`, nothing else | `NEXT_SECRET_ANALYTICS_DATABASE_URL` in the `kv_app_production` 1Password vault |
| `analyst` | The analyst | Read every table of `public`; create tables and views in a schema of its own, `analyst` | Held by the analyst; the owner resets it with `ALTER ROLE analyst PASSWORD '…'` |

`analytics_events` has one row per event:

```sql
CREATE TABLE analytics_events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id uuid NOT NULL UNIQUE,                  -- generated by the client per event
    received_at timestamptz NOT NULL DEFAULT now(), -- server time; cut days and windows on it
    client_time timestamptz,                        -- clock of the browser; orders the events of one visitor
    event text NOT NULL,                            -- name of the event, see the catalog
    visitor_id uuid NOT NULL,                       -- the visitor ID cookie
    wallet_address text,                            -- connected wallet, lower case
    wallet_chain_id integer,                        -- chain the connected wallet is on
    workspace_id text,                              -- workspace the event is about
    selected_account text,                          -- account the workspace selector is scoped to, {network}-{address}
    target_network text,                            -- network of the account acted on, e.g. ethereum-mainnet
    target_address text,                            -- account acted on: the Safe or the DAO
    safe_tx_hash text,
    transaction_hash text,                          -- onchain transaction, once it is sent
    path text,                                      -- path and query of the page
    referrer text,                                  -- referrer of the document, an http(s) URL
    user_agent text,
    country text,                                   -- ISO 3166-1 alpha-2, from Vercel's x-vercel-ip-country header
    app_version text,                               -- version of the bundle that sent the event
    environment text,                               -- NEXT_PUBLIC_ENV of the deployment
    props jsonb NOT NULL DEFAULT '{}',              -- props of the event, see the catalog
    automated boolean NOT NULL DEFAULT false,       -- e2e and bot traffic, see "Automated rows"
    schema_version smallint NOT NULL DEFAULT 1
);

CREATE INDEX analytics_events_received_at_idx ON analytics_events (received_at);
CREATE INDEX analytics_events_event_received_at_idx ON analytics_events (event, received_at);
CREATE INDEX analytics_events_visitor_id_idx ON analytics_events (visitor_id);
CREATE INDEX analytics_events_wallet_address_idx ON analytics_events (wallet_address);
CREATE INDEX analytics_events_safe_tx_hash_idx ON analytics_events (safe_tx_hash);
```

`analytics_writer` may insert only the columns the insert of `activityUtils` writes, every column but `id`, `received_at` and `schema_version` (a column-level `GRANT INSERT (…)`): a leaked connection string cannot read rows, pick `id`, backdate `received_at` or set `schema_version`. A column added to the insert is granted too: `GRANT INSERT (<column>) ON analytics_events TO analytics_writer`. `ON CONFLICT DO NOTHING` has no conflict target because naming `(event_id)` would need SELECT on it.

The default session time zone of `analyst` is UTC, so `date_trunc('day', received_at)` cuts days in UTC; a client that sends its own time zone when it connects (`PGTZ`, most JDBC tools) overrides that default, so write `date_trunc('day', received_at, 'UTC')` where it matters. What the events mean in a query is in [Reading the data](#reading-the-data).

Join keys with Safe and onchain data:

| Data | Key |
| --- | --- |
| A Safe | `target_network` + `target_address` (`selected_account` is the same pair as `{network}-{address}`) |
| A Safe transaction | `safe_tx_hash` (plus the Safe) |
| An executed transaction | `transaction_hash` on `safe_transaction_execute_success` |
| A signer | `wallet_address` (lower case) |
| A person across days | `visitor_id`, linked to wallets by `wallet_connect` |

### Running it locally

1. Create a Neon branch or any Postgres database and the table of [The database](#the-database) in it.
2. Put its connection string in `apps/app/.env` as `NEXT_SECRET_ANALYTICS_DATABASE_URL` (see `.env.example`).
3. Start with `NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED=true` (an override in `.env`, not in `config/.env.local`, which `pnpm dev` copies over `.env.local`; never commit it).
4. Open the app and check the `POST /api/activity` requests (204) and the rows in the table. BotID is bypassed locally.

### Deployment

`NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED=true` is committed in `config/.env.occ`. `NEXT_SECRET_ANALYTICS_DATABASE_URL` is an item of the `kv_app_production` 1Password vault, which the OCC deploy (and the production deploy) loads into `apps/app/.env` before the build, like the other `NEXT_SECRET_*` values. The Vercel builder ships that `.env` with the server functions and Next loads it when they start, so the deploy passes no runtime env for it.

## Runtime pipeline

`apps/app/instrumentation-client.ts` calls `analyticsUtils.init()` once on the client. The utility dynamically imports `@plausible-analytics/tracker` because the package reads browser globals and must not load during server rendering.

The tracker is initialised only when `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` is non-empty:

```ts
const domain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;

if (!domain) {
    return;
}

initPlausibleTracker({ domain, endpoint: '/api/analytics' });
```

The route `POST /api/analytics` (`modules/application/utils/proxyPlausibleUtils`) forwards each event to `https://plausible.io/api/event`. This keeps browser requests on our own origin so filter lists that block direct requests to `plausible.io` are less likely to drop events. It reads the body up to 64 KiB (413 above), answers 400 to a body that is not a JSON object, and forwards the event with its URL and referrer cut (see [Two sinks](#two-sinks)) and every other field as is. It forwards the client IP as `X-Forwarded-For` (the first entry of the incoming one), `Content-Type`, and the browser headers Plausible's bot filter reads ([what your proxy must forward](https://plausible.io/docs/proxy/introduction)): `User-Agent`, `Accept`, `Accept-Language`, `Origin`, `Sec-CH-UA*`, `Sec-Fetch-*`, `Pragma` and `Cache-Control`. It never forwards `Cookie`, `Authorization` or `Referer`, though Plausible lists `Referer`: it holds the full page URL with its query. It answers with Plausible's status, body and `x-plausible-dropped` header, which Plausible sets on an event its bot filter dropped while still answering 202, or 502 when Plausible cannot be reached or takes more than 5 seconds. It replaces a rewrite in `next.config.mjs`: an external rewrite forwards every request header, so the browser's cookies for the app (the visitor id, the connected accounts in `wagmi.store`) went to plausible.io with each event.

The proxy is not an authentication boundary. Plausible event ingestion is a public analytics endpoint keyed by site domain and event URL; no API key is used in client analytics. Do not send secrets, PII, wallet addresses, transaction hashes, calldata, DAO IDs, proposal titles, or free-form user input as event props.

`@plausible-analytics/tracker` defaults `autoCapturePageviews` and `bindToWindow` to `true`, so enabling `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` also enables automatic pageview tracking and exposes `window.plausible` for Plausible's installation verifier. Custom APP-999 events are additional events on top of that pageview surface.

## Environment behavior

Tracking is controlled by committed env config plus deployment overrides:

| Environment config | `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | Behavior |
| --- | --- | --- |
| `config/.env.development` | `dev.app.aragon.org` | Development deploys emit to the dev Plausible site. |
| `config/.env.production` | `app.aragon.org` | Production emits to the production Plausible site. |
| `config/.env.occ` | `new.app.aragon.org` | OCC emits to its own Plausible site, separate from production. |
| `config/.env.preview` | unset | PR previews do not emit unless Vercel/1Password injects an override. |
| `config/.env.staging` | unset | Staging does not emit unless deployment secrets inject an override. |
| `.env.local` | IC-local | Never commit local analytics overrides. |

The wrapper treats `undefined` and `''` as disabled. This prevents an empty env var from reaching the tracker as a falsy domain.

## Local and preview verification

Preferred smoke-test target: an Aragon-owned deployment with a real Plausible site configured, currently `dev.app.aragon.org` for development.

Localhost is intentionally not a reliable Network-tab success path. The tracker defaults `captureOnLocalhost` to `false`, and the wrapper does not expose that option. If you run locally with `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` set, the expected local signal is the Plausible ignored-event log for localhost, not a successful `POST /api/analytics` request.

For PR previews, events emit only if the preview deployment receives `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` from deployment secrets or an explicit environment override. Otherwise the analytics utilities no-op.

## Event naming

APP-999 product events use snake_case identifiers, not Title Case dashboard labels.

Use grouped prefixes for lifecycle/funnel telemetry:

- `wizard_*`
- `transaction_*`
- `action_*`

Rationale:

- event names are stable code IDs;
- prefixes group related funnel events;
- TypeScript unions catch typos;
- dashboards can segment by event props such as `flow` and `transactionTypeEvent`;
- Title Case click-goal names are too easy to attach to the wrong lifecycle point.

Do not name a click after a later business outcome. For example, a submit-button click before wallet signing is not a DAO publish event. DAO creation success is represented by a transaction terminal event with DAO-specific props.

Plausible funnels are built from defined goals, not raw event rows. Event props can participate in a funnel only by creating property-filtered goals in Plausible (up to three property constraints per goal) and then using those goals as funnel steps. Keep top-level event names meaningful on their own; props are dimensions/constraints, not a replacement for registering goals.

## Event transport API

Application product code should use:

```ts
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';

plausibleAnalyticsUtils.track('wizard_submit', {
    flow: 'create_dao',
    network,
    hasEns: ens !== '',
    hasAvatar: avatar != null,
});
```

`plausibleAnalyticsUtils` is the app-owned taxonomy layer. It accepts `string | number | boolean | null | undefined` prop values, drops nullish entries and values that look like an address or a hash, stringifies numbers and booleans, and delegates to `analyticsUtils.trackEvent` with Plausible-compatible string props and the untouched `privateProps`.

The catalog is the `plausibleAnalyticsEventNames` array; `PlausibleAnalyticsEventName` is derived from it, and `/api/activity` uses it as its allow-list. Use `analyticsUtils.trackEvent` directly only for shared pipeline tests: the events store refuses names outside the catalog. No product code calls it directly.

## Shared props

| Prop | Type before normalization | Meaning |
| --- | --- | --- |
| `flow` | string | Product flow that emitted the event. |
| `transactionTypeEvent` | string | Low-cardinality transaction purpose inside a product flow. This is the only transaction classification sent on analytics events. |
| `network` | string | DAO or transaction network. |
| `chainId` | number | Required EVM chain ID. |
| `pluginInterfaceType` | string | Governance plugin interface type when relevant. |

`transactionType` is a separate backend enum used by the pending-transaction manager for resume, duplicate detection, and indexing. It is intentionally not included in Plausible payloads; do not add it as a second analytics dimension.

Known `flow` values:

| Value | Meaning |
| --- | --- |
| `create_dao` | New DAO creation wizard and publish transaction. |
| `governance_designer` | Add/create governance process wizard. |
| `create_proposal` | Proposal creation wizard and publish transaction. |
| `direct_execute_actions` | Direct admin action execution flow. |
| `proposal_execution` | Execute existing proposal. |
| `proposal_vote` | Vote on existing proposal. |
| `safe_create_transaction` | Safe transaction wizard (`wizard_*` only; the transaction itself is tracked by `safe_transaction_create_*`). |
| `safe_proposal_result` | `transaction_*` events of `SafeProposalTransactionDialog`, the result of a Safe body of a DAO process. They carry `network`, `status` and `proposalStage`, no `transactionTypeEvent` or `chainId`. |

Known `transactionTypeEvent` values:

| Value | Flow |
| --- | --- |
| `dao_create` | `create_dao` |
| `governance_proposal_create` | `create_proposal` |
| `admin_instant_execute` | `direct_execute_actions` |
| `governance_proposal_execute` | `proposal_execution` |
| `governance_proposal_vote` | `proposal_vote` |

## Event catalog

### `wizard_start`

Fires once when an analytics-enabled wizard mounts with an active step.

Required props:

| Prop | Notes |
| --- | --- |
| `flow` | Product flow. |

Optional props:

| Prop | Notes |
| --- | --- |
| `pluginInterfaceType` | Present on create-proposal wizards. |

### `wizard_step`

Fires when the active wizard step changes, including the initial active step with `direction: direct`. Duplicate same-step renders are suppressed.

Required props:

| Prop | Notes |
| --- | --- |
| `flow` | Product flow. |
| `stepKey` | Wizard step ID. |
| `stepIndex` | Zero-based step index. |
| `direction` | `direct`, `forward`, or `back`. |

Optional props:

| Prop | Notes |
| --- | --- |
| `pluginInterfaceType` | Present on create-proposal wizards. |

### `wizard_validation_blocked`

Fires when the user attempts to move forward or submit and validation blocks progress.

Required props:

| Prop | Notes |
| --- | --- |
| `flow` | Product flow. |
| `stepKey` | Active wizard step ID. |
| `stepIndex` | Zero-based active step index. |
| `attempt` | `next` or `submit`. |
| `errorCount` | Number of top-level validation error keys. |

Never send field names, invalid values, validation messages, proposal body text, addresses, ENS, or metadata.

### `wizard_submit`

Fires when a wizard reaches its final submit action and starts/opens the committed next step.

Flow-specific props:

| Flow | Additional props |
| --- | --- |
| `create_dao` | `network`, `hasEns`, `hasAvatar` |
| `governance_designer` | `setupMode`, conditional `stageCount` |
| `create_proposal` | `actionCount`, `hasActions`, `pluginInterfaceType` |
| `direct_execute_actions` | `actionCount` |
| `safe_create_transaction` | `actionCount` |

`create_dao` fires after the wallet guard succeeds and before opening the Publish DAO transaction dialog. DAO transaction submission/success is tracked by transaction events, not by this event.

### `action_added`

Fires when exactly one proposal/direct-execute action is added to the action form.

Required props:

| Prop | Notes |
| --- | --- |
| `source` | Currently `form`. |
| `actionCategory` | Low-cardinality action bucket. |
| `count` | Omitted for single-action adds. |

Known `actionCategory` values:

| Value | Rule |
| --- | --- |
| `native_withdraw` | Action type contains `withdraw`. |
| `native_metadata_update` | Action type contains `metadata`. |
| `external_contract_call` | Action type contains `external`. |
| `unknown_native` | Fallback for unrecognized single/native actions. |
| `mixed` | Batch-only category when added actions span categories. |

### `action_added_batch`

Fires when multiple proposal/direct-execute actions are added in one operation.

Required props:

| Prop | Notes |
| --- | --- |
| `source` | Currently `form`. |
| `actionCategory` | Shared category if all added actions match one; otherwise `mixed`. |
| `count` | Number of actions added. |

### `transaction_start`

Fires when a transaction send attempt starts.

Required props:

| Prop | Notes |
| --- | --- |
| `flow` | Product flow. |
| `transactionTypeEvent` | Low-cardinality transaction purpose. |
| `network` | Transaction network. |
| `chainId` | Required chain ID. |
| `attemptKind` | `new` or `resume`. |

Optional props:

| Prop | Notes |
| --- | --- |
| `actionCount` | Present for direct execute-actions. |

DAO publish/create attempt is `transaction_start` with `flow: 'create_dao'` and `transactionTypeEvent: 'dao_create'`.

### `transaction_stage`

Fires for intermediate transaction lifecycle milestones.

Required props:

| Prop | Notes |
| --- | --- |
| `flow` | Product flow. |
| `transactionTypeEvent` | Low-cardinality transaction purpose. |
| `network` | Transaction network. |
| `chainId` | Required chain ID. |
| `status` | Currently `submitted` or `confirmed`. |

### `transaction_end`

Fires when a transaction reaches a terminal success milestone.

Required props:

| Prop | Notes |
| --- | --- |
| `flow` | Product flow. |
| `transactionTypeEvent` | Low-cardinality transaction purpose. |
| `network` | Transaction network. |
| `chainId` | Required chain ID. |
| `status` | `confirmed` or `indexed`. |

DAO creation success is `transaction_end` with `flow: 'create_dao'`, `transactionTypeEvent: 'dao_create'`, and a success `status`.

### `transaction_failed`

Fires once per transaction dialog lifecycle when a transaction flow fails.

Required props:

| Prop | Notes |
| --- | --- |
| `flow` | Product flow. |
| `transactionTypeEvent` | Low-cardinality transaction purpose. |
| `network` | Transaction network. |
| `chainId` | Required chain ID. |
| `errorClass` | Error class name only, or `unknown`. |

Optional props:

| Prop | Notes |
| --- | --- |
| `step` | Step where failure happened, e.g. `PREPARE`, `APPROVE`, `CONFIRM`, `INDEXING`. |
| `status` | Present as `send_error` for direct execute-actions failures. |

Never send raw error messages, stacks, revert reasons, provider payloads, calldata, addresses, hashes, or proposal metadata.

### OCC workspace and Safe events (APP-1583)

`Private` lists the `privateProps` sent to the events store only. `Account` is `targetNetwork` + `targetAddress` of the account acted on; for the `safe_transaction_*` events it is the Safe the transaction goes through. `Workspace` is `targetWorkspaceId`.

| Event | Fires | Props | Private |
| --- | --- | --- | --- |
| `getting_started_start` | Getting started screen shown | | |
| `getting_started_success` | Its selected accounts are added, or the user chooses to add accounts later (`accountCount: 0`) | `accountCount` | Workspace |
| `workspace_create_start` | Add workspace dialog opened | | |
| `workspace_create_success` | Workspace created or imported, before the app navigates to it | `mode`: `new` or `import` | Workspace: the new one |
| `account_add_start` | A selection of accounts confirmed (`existing`), the create account dialog opened (`create`), "add to workspace" clicked on the banner of an account the workspace does not hold (`external`) | `method`: `existing`, `create` or `external`; `count` | |
| `account_add_success` | Once per account actually added | `method`; `accountType`: `dao` or `safe`; `network` | Account; Workspace: the one it was added to |
| `todo_click` | A to-do opened from the list or the overview preview | `todoType`: `proposal` or `transaction`; `source`: `list` or `preview` | Account (the DAO of a proposal, the Safe of a transaction); `safeTxHash` for a transaction |
| `safe_transaction_create_start` | Create clicked, once the transaction is prepared | `network`; `actionCount`; `simulationStatus`: `success`, `failed` or `not_run` | Account, `safeTxHash` |
| `safe_transaction_create_success` | The Safe transaction service accepted the transaction with the proposer's signature | as the start | as the start |
| `safe_transaction_create_failed` | The attempt failed, a wallet rejection included | as the start, plus `step` and either `errorClass` or `status`: `wallet_rejected` or `queue_changed` | as the start |
| `safe_transaction_sign_start` | The owner starts signing | `network`; `confirmations`, the count before this one; `confirmationsRequired` | Account, `safeTxHash` |
| `safe_transaction_sign_success` | The service accepted a signature submitted in this attempt | as the start | as the start |
| `safe_transaction_sign_failed` | The attempt failed (a wallet rejection included) or needed no signature | as the start, plus `step` and either `errorClass` or `status`: `wallet_rejected`, `already_confirmed`, and in the proposal dialog also `threshold_reached`, `executor_approval`, `plan_changed` or `not_signed` | as the start |
| `safe_transaction_execute_start` | The execution starts | `network`; `executorApproval`: `true` when the execution itself carries the executor's approval (proposal dialog only) | Account, `safeTxHash` |
| `safe_transaction_execute_success` | The execution is confirmed onchain | as the start | Account, `safeTxHash`, `transactionHash` |
| `safe_transaction_execute_failed` | The execution failed or settled with another outcome | as the start, plus either `errorClass` or `status`: `wallet_rejected`, `authority_changed`, `rejected`, `effect_missing`, `outer_revert` or `execution_failure` | Account, `safeTxHash`, `transactionHash` when there is one |
| `address_book_contact_add`, `_edit`, `_remove` | The name is saved or removed | `network`, `all` for a name saved for all networks | |
| `workspace_export` | The export is downloaded | | |
| `workspace_delete` | A workspace is deleted from this browser | | |

The `safe_transaction_sign_*` and `safe_transaction_execute_*` events come from the dialogs of the Safe queue (`SafeApproveTransactionDialog`, also for approving a queued rejection, and `SafeExecuteTransactionDialog`) and from `SafeProposalTransactionDialog` (a Safe that is a body of a DAO process), which also keeps its `transaction_*` events.

Each attempt sends one start and at most one success or failure. A request the user rejected in the wallet fails with `status: wallet_rejected`; any other error with `errorClass`, the error's name, as for `transaction_failed`. `status: rejected` of `safe_transaction_execute_failed` is not the user: the Safe's own validity check refused the transaction before it was sent. `step` is the part of the attempt that failed: `check` (the checks against fresh Safe state), `sign` (the wallet signature) or `submit` (the call to the Safe transaction service).

An attempt whose outcome is not known yet sends nothing until it is: a signature the service may or may not have received, an execution still pending. An attempt left open by closing the dialog or the tab has no end; only a pending execution is settled, without a second start, once it is followed up in the dialog opened again, after a reload too.

A rejection transaction, which rejects a queued one on its nonce, is recorded as `safe_transaction_create_*` with `actionCount: 0` and `simulationStatus: not_run`.

`simulationStatus` is the result of the last simulation the user ran on exactly the calls being created; `not_run` when there was none, when the actions changed since, or when the simulation could not run.

### Private props of the wizard and transaction events

The props of `wizard_*`, `action_added*` and `transaction_*` are unchanged. To the events store they also carry, where the flow has one, the account they are about: the DAO of a proposal, vote, execution or governance change (`targetNetwork`, `targetAddress`), the Safe of the Safe transaction wizard, and for the proposal dialog of a Safe also `safeTxHash`. `transaction_stage`, `transaction_end` and `transaction_failed` carry `transactionHash` once the transaction is sent. The create DAO flow has no target before the DAO exists, and `ExecuteActionsDialog` closes before the wallet returns a hash.

A target that is not a known network with a valid address, or a hash that is not 32 bytes, is left out by `plausibleAnalyticsUtils.getPrivateProps`, so the event is still stored.

### Reading the data

- A signature: `safe_transaction_create_success` (the proposer signs when the transaction is created) or `safe_transaction_sign_success`, by `wallet_address` on `safe_tx_hash`. An execution with `executorApproval` is the executor's approval without a signature event.
- An execution: `safe_transaction_execute_success`, with `transaction_hash`.
- The first workspace of a visitor is created without a dialog: its funnel is `page_view` → `wallet_connect` → `getting_started_start` → `getting_started_success`. `workspace_create_*` are the workspaces added after it.
- The Safe transaction funnel starts at `wizard_start` with `flow: safe_create_transaction`.
- Days and windows: `received_at`, cut in UTC. `client_time` orders the events of one visitor.
- A visitor is one browser profile. A wallet seen on several visitors is one person on several browsers; the link is every row that has both, `wallet_connect` at least.
- Exclude `automated` rows, the demo workspaces (`aragon-demo`, `xmaquina-demo`) and the team's own wallets.
- Inside an embedding site (the Safe app, Common Ground) the visitor has a separate `visitor_id` per embedding site. A browser that blocks third-party cookies there sends none, so every event gets a new one.

### Store-only events: `page_view`, `wallet_connect`, `app_resume`

Listed in `analyticsStoreEvents` (`analyticsUtils`), sent with `analyticsUtils.trackStoreEvent`, with the context and no props; never sent to Plausible and not in the catalog. `page_view` fires once on every pathname change (StrictMode included) and carries the workspace of the page (see [Context](#context)). `wallet_connect` fires when a wallet connects, an automatic reconnect on load included, or changes to another address (see [Context](#context)); it links the visitor to the wallet on every visit, even when nothing else happens. `app_resume` fires when the tab becomes visible after 30 minutes without an event in the store.

## Where each event fires

Each row names the component, dialog, hook or util that fires the events and the surfaces that reach it; a shared helper can be called from several surfaces. These are code paths, not the Plausible dashboard Goals covered in the next section. The wizard and transaction events are opt-in, so their component fires them only when it is given analytics metadata.

| Events | Fired by | Current application surfaces |
| --- | --- | --- |
| `wizard_start`, `wizard_step` | `WizardRoot` | `createDaoPageClient` (`create_dao`), `createProcessPageClient` (`governance_designer`), `createProposalPageClient` (`create_proposal`), `createExecuteActionsPageClient` (`direct_execute_actions`), and `SafeCreateTransactionWizard` (`safe_create_transaction`) |
| `wizard_validation_blocked` | `WizardForm` | The same five analytics-enabled wizards |
| `wizard_submit` | Flow page client | `createDaoPageClient`, `createProcessPageClient`, `createProposalPageClient`, `createExecuteActionsPageClient`, and `SafeCreateTransactionWizard` |
| `transaction_start`, `transaction_stage`, `transaction_end`, `transaction_failed` | `TransactionDialog` | `publishDaoDialog`, `publishProposalDialog`, `executeDialog`, and `voteDialog`, when passed an `analytics` prop |
| `transaction_start`, `transaction_stage`, `transaction_end`, `transaction_failed` | `SafeProposalTransactionDialog` | Result of a Safe body of a DAO process (`safe_proposal_result`) |
| `transaction_start`, `transaction_stage`, `transaction_failed` | `ExecuteActionsDialog` | Direct admin action execution (`direct_execute_actions`) |
| `action_added`, `action_added_batch` | `useProposalActionsField` | Proposal and direct-execute action forms |
| `page_view`, `wallet_connect`, `app_resume` | `AnalyticsContextSync` | Every page, events store only |
| `getting_started_*` | `WorkspaceGettingStarted` | Workspace entry page |
| `workspace_create_*` | `AddWorkspaceDialog` | Create or import a workspace |
| `account_add_*` | `workspaceAnalyticsUtils` | `WorkspaceAddAccountsDialog`, `WorkspaceCreateAccountDialog`, `WorkspaceExternalAccountBanner`, `WorkspaceGettingStarted`, `workspaceDetailsPageClient` |
| `todo_click` | `workspaceAnalyticsUtils` | `WorkspaceTodoListItem`, `WorkspaceTodoPreviewItem` |
| `safe_transaction_create_*` | `useSafeTransactionAnalytics` | `SafeCreateTransactionDialog` |
| `safe_transaction_sign_*`, `safe_transaction_execute_*` | `useSafeTransactionAnalytics` | `SafeApproveTransactionDialog`, `SafeExecuteTransactionDialog`, `SafeProposalTransactionDialog` |
| `address_book_contact_*` | Dialog | `WorkspaceAliasDialog`, `WorkspaceRemoveAliasDialog` |
| `workspace_export` | Hook | `useExportWorkspace` |
| `workspace_delete` | Dialog | `WorkspaceDeleteConfirmDialog` |

## Plausible dashboard declarations

Plausible is a passive receiver. It has no registry of the app's event names; it only learns an event exists once the tracker sends it to `/api/event`. Both steps are required, in order: the app emits the event, and a matching Custom event Goal exists for the count to appear. A Goal with no matching event sits at zero forever, and an event with no Goal is received but never shown. Past events are not backfilled, so a Goal counts only from when you create it.

In the development site (`dev.app.aragon.org`), production site (`app.aragon.org`) and OCC site (`new.app.aragon.org`), create one Custom event Goal for each exact event name the app emits:

- `wizard_start`
- `wizard_step`
- `wizard_submit`
- `wizard_validation_blocked`
- `action_added`
- `action_added_batch`
- `transaction_start`
- `transaction_stage`
- `transaction_end`
- `transaction_failed`

In the OCC site (`new.app.aragon.org`), also one Goal for each event of [OCC workspace and Safe events](#occ-workspace-and-safe-events-app-1583). Never one for the store-only events (`page_view`, `wallet_connect`, `app_resume`), which Plausible does not receive.

Create property-filtered Goals only when a funnel needs a specific segment, using `flow` and/or `transactionTypeEvent` (Plausible allows up to three property constraints per Goal). Do not register Goals for names the app does not emit, such as the backend `transactionType` or Title Case labels; a Goal for a non-emitted name is a permanent zero. When a new surface ships, add its name to `PlausibleAnalyticsEventName`, emit it from that UI, then register the Goal.

Renaming an emitted property key does not require rebuilding event Goals. The ten event names above are unchanged, so unfiltered Goals and their funnels keep working. Only update Goals, funnels, and saved filters that constrain on `transactionKind`: edit those in place to `transactionTypeEvent`. Historical events keep the old key, so segmented data splits at the rename boundary; do not dual-send both keys to paper over it.

## Adding a new event

1. Add the name to `plausibleAnalyticsEventNames` in `plausibleAnalyticsUtils.ts` when a new top-level event name is needed; the events store accepts it from then on.
2. Emit from the lifecycle point that matches the event name. Do not emit a business-outcome event from an earlier click handler.
3. Keep props low-cardinality. Use booleans for presence/absence (`hasEns`, `hasAvatar`, `hasActions`) and buckets for broad categories.
4. Add tests at the owner component/hook boundary and at the utility boundary if the normalization contract changes.
5. Register the exact custom-event Goal in each Plausible site that should report it.

