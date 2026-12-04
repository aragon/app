# Create workspace (v1)

Implementation plan for the workspace creation flow. Written to be picked up cold — every decision, file and
deviation is recorded here.

Background on the wider workspaces effort (Safe accounts, aggregated pages, registry options) lives in
`workspaces.md` on the `app-1096-outstanding-aragon-workspaces-questions` branch. That branch already ships a
`workspace` module with assets/transactions/members pages against a mocked registry. **This work branches off
`main` instead and builds the module from scratch**, so the two will need reconciling — see
[Relationship to branch 1096](#relationship-to-branch-1096).

## Scope

In scope:

- A `workspace` module under `src/modules/workspace/`.
- A `/create/workspace` wizard page modelled on `/create/dao`: workspace metadata, a list of targets, a list of
  accounts (each account with optional metadata).
- A mocked, `localStorage`-backed workspace registry.
- The workspace pages (`/overview?ws=…` and the other sections, see [Routes and layouts](#routes-and-layouts)) with
  the workspace layout and navigation.
- A CTA on the explore page.
- The whole feature behind the `workspaces` feature flag.

Out of scope (deliberate, deferred to follow-ups):

- An account `type` picker — the type is detected, not chosen.
- The other four workspace query endpoints (assets, transactions, proposals, members).
- Target-based account discovery.
- Editing and deleting workspaces.
- Per-account `links` / `nickname` metadata.
- A real registry (on-chain or off-chain authenticated) and any backend API.
- Server-side prefetching of workspaces.

## Data model

Domain types live in `src/modules/workspace/api/workspaceService/domain/`. They are deliberately kept
byte-compatible with branch 1096 apart from the addition called out below.

```ts
// workspace.ts
interface IWorkspace {
    id: string;                     // a UUID: the `ws` query parameter, or the path of /workspace/{id}/settings
    name: string;
    description: string;
    avatar: string | null;          // ipfs:// URI or null
    links: IResource[];             // `IResource` from @/shared/api/daoService
    accounts: IWorkspaceAccount[];
    targets: IWorkspaceTarget[];    //                                       (NEW vs 1096)
}

// workspaceAccount.ts
interface IWorkspaceAccount {
    id: string;                     // `${network}-${checksummedAddress}` — equals the backend daoId
    type: WorkspaceAccountType;     // always DAO in v1 (no UI field)
    address: string;
    network: Network;
    metadata?: {                    // omitted entirely when the user adds none
        name: string;
        description?: string;
        avatar?: string;            // ipfs:// URI
    };
}

// workspaceTarget.ts
interface IWorkspaceTarget {
    address: string;
    network: Network;
}

// enum/workspaceAccountType.ts
enum WorkspaceAccountType {
    DAO = 'DAO',
    SAFE = 'SAFE',
}
```

`type` has no form field: it is detected from the accounts API (see [Account resolution](#account-resolution)),
so stored objects satisfy `IWorkspaceAccount` and 1096's pages can consume them unchanged.

A target is an **opaque `{ network, address }` pair in v1** — no derived behaviour, no validation beyond address
format. The next phase is expected to scan targets for permissions/access control and offer the discovered
accounts for the user to add, which is why Targets is entered *before* Accounts in the wizard.

## Wizard

Route `/create/workspace`, three steps:

| Order | Step id    | Content                                                        |
| ----- | ---------- | -------------------------------------------------------------- |
| 0     | `METADATA` | name, avatar, description, resources                           |
| 1     | `TARGETS`  | repeatable `{ network, address }` rows, may be empty            |
| 2     | `ACCOUNTS` | repeatable `{ network, address, metadata? }` rows, optional |

`CreateWorkspacePageClient` renders `WorkspaceWizard` (`components/workspaceWizard/`); `WorkspaceWizardStep` fixes the
steps, and the page passes its translation namespace, default values and submit action.

Metadata is step 0 because naming the thing first reads as a creation flow and leaves the first screen as a text
field rather than an address row. Targets precede Accounts for the discovery reason above.

### Form data

`src/modules/workspace/components/createWorkspaceForm/createWorkspaceFormDefinitions.ts`:

```ts
interface ICreateWorkspaceFormMetadataData {
    name: string;
    avatar?: IInputFileAvatarValue;
    description: string;
    resources: IResourcesInputResource[];
}

interface ICreateWorkspaceFormNetworkAddress {
    network: Network;
    address: string;
}

interface ICreateWorkspaceFormAccountMetadata {
    name: string;
    description: string;
    avatar?: IInputFileAvatarValue;
}

interface ICreateWorkspaceFormAccount extends ICreateWorkspaceFormNetworkAddress {
    metadata?: ICreateWorkspaceFormAccountMetadata;
}

interface ICreateWorkspaceFormData extends ICreateWorkspaceFormMetadataData {
    targets: ICreateWorkspaceFormNetworkAddress[];
    accounts: ICreateWorkspaceFormAccount[];
}
```

The metadata step is `createDaoFormMetadata` **minus the `ens` field** — a DAO has an ENS subdomain because it
registers one on-chain; a workspace has no contract and nothing to register. Everything else (`name` max 128,
`description` max 480 with `sanitizeMode: 'multiline'`, `AvatarInput`, `ResourcesInput`) is the same.

### Rows

Rows are a `useFieldArray` + `Card`-per-row structure modelled on `resourcesInput` / `resourcesInputItem`:
an "Add" button under the list, an overflow `Dropdown` per row with a remove action.

`AddressesInput` is intentionally **not** reused. It is typed to `ICompositeAddress[]` and its dedupe
(`addressesListUtils.checkIsAlreadyInList`) compares addresses only, which would wrongly reject the same address
on two different networks — a legitimate case, e.g. a Safe deployed at one address on several chains.

Each row has:

- `NetworkInput` — the new shared network dropdown (below).
- gov-ui-kit `AddressInput`, with `chainId={networkDefinitions[row.network].id}` so ENS resolution and the
  explorer link follow the row's own network.

Account rows additionally have a **collapsible metadata block** toggled by a button inside the card, revealing
`AvatarInput`, name and description. Local `useState` per row drives the toggle; collapsing clears the block via
`setValue(metadataFieldName, undefined)` so an untouched or cleared block stores no `metadata` key at all.
When any metadata field is filled, `metadata.name` is required (1096 types `name` as non-optional inside the
block).

### Validation

- Addresses: format (`addressUtils.isAddress` plus `AddressInput`'s ENS resolution), then — **for accounts only** —
  resolved against `POST /v2/workspaces/query/accounts` (see [Account resolution](#account-resolution)). Targets are
  arbitrary addresses and are never resolved.
- Duplicates: rejected on the `(network, address)` pair **within** a list. The same pair may appear as both a
  target and an account. Same address on different networks is legal.
- Changing a row's network re-triggers validation of that row's address field (`useFormContext().trigger`),
  otherwise a duplicate created by switching networks would slip through `mode: 'onTouched'`.
- Accounts and Targets are both optional. Accounts start with one removable row, Targets start empty.
- New rows default to `Network.ETHEREUM_SEPOLIA`, matching `createDaoFormNetwork`'s default.

## Shared `NetworkInput`

`src/shared/components/forms/networkInput/` — new peer of `avatarInput` / `resourcesInput` / `addressesInput`.

gov-ui-kit has **no** `Select`/`Combobox` component (form primitives are inputText/inputNumber/radio/checkbox/
textArea/inputFileAvatar + a `Dropdown` menu), so the dropdown is composed:

- `InputContainer` with `useCustomWrapper` for the label/helpText/alert, fed from `useFormField`.
- `Dropdown.Container` with a `customTrigger` button showing the selected network's logo, name and testnet/beta
  tag plus a chevron.
- One `Dropdown.Item` per network, `selected` on the active one.

Options are `networkUtils.getSupportedNetworks()` filtered by `!networkDefinitions[network].disabled` and sorted
by `networkDefinitions[network].order`. Testnets are included and tagged, because testnet DAOs such as
`ETHEREUM_SEPOLIA` ones must be addable through the form. No network sets
`disabled: true` today, so the filter is currently a no-op guard.

`onValueChange` is exposed so a consumer can re-trigger sibling validation.

## Submit

Submitting opens `WorkspaceDialogId.PUBLISH_WORKSPACE` with the form values (`WorkspaceWizard` tracks
`wizard_submit`).

### Ownership

Workspaces have no owner and need no wallet: a client-written owner would protect nothing while the registry is
local. Ownership belongs to the future registry, on publish.

`publishWorkspaceDialog` is **not** a `TransactionDialog` — there is no transaction. It is a plain gov-ui-kit
`Dialog.Header` / `Dialog.Content` / `Dialog.Footer` with local `status` state (`idle | pending | error |
success`), a summary of what is about to be created, an `AlertCard` + retry on error, and a link to the created
workspace on success.

Submit sequence:

1. Pin the workspace avatar file, if any, via `usePinFile` → CID.
2. Pin each account metadata avatar file, if any, via `usePinFile` → CIDs. This is why the flow lives in a
   dialog: it is N+1 pin calls, each of which can fail.
3. `publishWorkspaceDialogUtils.buildWorkspace()` maps form values to `Omit<IWorkspace, 'id'>` —
   `resources` → `links` (same rename `publishDaoDialogUtils.prepareMetadata` does), avatar files → `ipfs://`
   URIs via `ipfsUtils.cidToUri`, account ids via `workspaceUtils.buildAccountId`, `type: DAO`.
4. `useCreateWorkspace` → `workspaceService.createWorkspace`, which assigns the id and persists.
5. Success state links to the new workspace's overview, `/overview?ws={id}`.

Pinning works from the client because `usePinFile` wraps `pinFileAction`, a `'use server'` server action —
`NEXT_SECRET_IPFS_JWT` never reaches the browser.

## Registry

`workspaceService` is shaped like a normal service (async, rejects with `AragonBackendServiceError`) so swapping
local storage for real requests is a single-method change:

- `getWorkspace({ urlParams: { id } })` → the stored workspace; rejects with `notFoundCode` / 404 when absent.
- `getWorkspaceList()` → every stored workspace, read by the workspace switcher through `useWorkspaceList`. The
  publish dialog invalidates it after creating a workspace so the new one is listed straight away.
- `ensureDefaultWorkspace()` → `{ workspace, isCreated }`: the default workspace, the first one of the persistent
  registry, after creating an empty "My workspace" when the registry holds none. Read through `useDefaultWorkspaceId`
  (see below).
- `createWorkspace({ body })` where `body` is `Omit<IWorkspace, 'id'>` → assigns a UUID (`crypto.randomUUID()`),
  writes to the persistent registry, resolves with the full `IWorkspace`.
- `addWorkspaceAccounts({ urlParams: { id }, body: { accounts } })` → appends accounts to the stored workspace in one
  write, reading it in the same step instead of taking the whole workspace from the caller, so a change stored since
  the caller read it (another tab, a cached copy) is kept; an account already held, or listed twice, is not added
  twice, and nothing is written when no account is new. Rejects with `notFoundCode` / 404 when absent. Called by
  Getting started through `useAddWorkspaceAccounts`.
- `addWorkspaceAccount({ urlParams: { id }, body: { account } })` → `addWorkspaceAccounts` with one account. Called by
  `WorkspaceExternalAccountBanner` and the Add accounts dialog through `useAddWorkspaceAccount`.
- `updateWorkspaceDetails({ urlParams: { id }, body })` where `body` is `name`, `description`, `avatar` and
  `links` → replaces those fields of the stored workspace, reading it in the same step like `addWorkspaceAccount`.
  Called by `WorkspaceEditDetailsDialog`.
- `removeWorkspaceAccount({ urlParams: { id }, body: { accountId } })` → drops one account; a workspace not holding
  it is returned unchanged. Rejects like `addWorkspaceAccount`. Called by the workspace settings page.
- `exportWorkspace({ urlParams: { id } })` → one workspace as `{ version: 1, workspace }`, without its ID. Links
  saved without a protocol get `https://`: the resources input accepts them, the import validation does not.
- `importWorkspace(json)` → validates an `exportWorkspace` file and stores it as a **new** workspace with a new UUID,
  never overwriting one. It always writes the persistent
  registry, never the demo session one, so a workspace imported while a demo workspace is open does not vanish.
- `exportWorkspaceRegistry()` → the complete active registry as formatted JSON.
- `importWorkspaceRegistry(json, merge?)` → validates the full registry before writing it.

The persistent registry uses local-storage key `aragon-workspaces`. Known fixture workspace IDs activate the
tab-scoped `workspaceDemo.fixture.json` registry before the first workspace read, so copied demo account URLs also work
in a fresh tab. Opening the landing-page demo link resets that session registry to the fixture. The first read or
write of the persistent registry (e.g. on `/workspace` or a persistent workspace) discards it; persistent and demo
workspaces therefore never appear together or overwrite one another.

The registry is never taken from the URL inside the service. A workspace's registry follows from its ID
(`workspaceUtils.getRegistryScope`, demo IDs are reserved), new workspaces always land on the persistent one, and
`getWorkspaceList(scope)` takes it from `useWorkspaceList`, which derives it from the workspace the URL names (the
path of `/workspace/{id}/settings`, else `ws`), without resolving the default workspace: lists are read outside the
workspace pages too, where nothing must create one. The same
`WorkspaceRegistryScope` is part of the list query key, so a cached demo list never answers for the persistent one
(e.g. `/workspace` deciding where to go right after the demo). `workspaceServiceKeys.workspaceList()` without a scope
matches both lists, which is what writes invalidate.

The debug panel downloads and restores the active registry, and deletes the persistent one (`aragon-workspaces`).
Import and deletion ask for a browser confirmation, as both discard the browser-only workspaces; deletion then opens
`/workspace`, so a connected wallet lands on Getting started. The fixture contains Aragon and XMAQUINA
workspaces, each with a standalone Polygon Safe, and uses the regular workspace layout, navigation, queries, and
account interactions instead of parallel demo UI.

Workspace payload reads never modify the selected registry: `getWorkspace` and `getWorkspaceList` return what is
stored, and reaching the persistent registry only discards the disposable session fixture. The one exception is the
default workspace. Every workspace page runs with at least one workspace, as a link without a workspace opens the
default one (see [workspaceRoutingV2.md](./workspaceRoutingV2.md), open question 9), so `ensureDefaultWorkspace`
creates an empty "My workspace" when the persistent registry is empty. `createWorkspace` never does.

- **Default workspace** — the first workspace of the persistent registry, in insertion order. A default the user
  picks can come later.
- **Who ensures it** — `WorkspaceGate` (every workspace page and wizard) and the `/workspace` entry route, through
  the `useDefaultWorkspaceId` query. Never on a demo workspace, whose pages must not reach the persistent registry: that
  would drop the demo registry.
- **A query that may write** — the write is idempotent (read and write in one step, nothing written once a workspace
  exists), and as a query it is shared by every reader and deduplicated across concurrent renders and strict mode,
  which a mutation fired from an effect is not. Two tabs reading an empty registry at the same instant could each
  create one; accepted, as the first one stays the default and the other is an ordinary empty workspace.
- **On creation** — the query invalidates the workspace lists read while the registry was empty and marks the
  onboarding pending (`workspaceOnboardingUtils`, see [Getting started](#getting-started)), whichever page created
  it. A visitor arriving by a shared link stays on the shared page, as only the `/workspace` entry route reads the
  marker; they get Getting started the next time they enter through it with a wallet. The mark is written in the
  query function, on creation only, as a cached result must not mark it again once Getting started is done.
- **Not from `/create/workspace`** — the create wizard is not behind the gate and creates nothing first: a new user
  who starts there gets no "My workspace", the created workspace becomes the default, and Getting started is not owed.

IDs are UUIDs (`crypto.randomUUID()`) for every workspace, the default one included: they end up in shared URLs, so
they have to be unique across devices, and the name is display-only. Workspaces stored before with slug IDs keep
working, an ID being an opaque string. Unreadable storage reads as empty and is overwritten on the next write —
acceptable, as only outside tampering can produce it.

### Consequence: no server prefetch

`localStorage` is client-only, so the pages on "All accounts" are thin `Page.Container` shells with **no**
`prefetchQuery`; their client components call `useWorkspace`, and `workspaceService` rejects when called on the
server. This diverges from the prefetch-then-hydrate pattern in `dataFetching.md` and is the one shape that can
work with a client-side registry. It reverts to the normal pattern when a real registry lands. Do not add a server
prefetch of anything that comes out of the registry while it is `localStorage`-backed — it will always miss and can
produce hydration mismatches.

**Pages naming an account are the exception, and not one that breaks the rule.** They read nothing from the
registry: an account ID is a DAO ID, so the DAO is read straight from the URL — by `LayoutWorkspaceAccount` for the
account on the path of an account page, by `WorkspaceDaoBoundary` for a DAO `scope` of a section page. The
*workspace* still cannot be prefetched; the *account* always can.

## Routes and layouts

`src/app/create/layout.tsx` currently applies `LayoutWizardCreateDao` to everything under `/create`, and that
component hardcodes `name="app.governance.layoutWizardCreateDao.name"` → **"Create DAO"**. Reusing it as-is
would put "Create DAO" in the workspace wizard header, and a nested layout would double-wrap `LayoutWizard`.

So the layout moves down one level, one thin wrapper per flow:

- **delete** `src/app/create/layout.tsx`
- **add** `src/modules/application/components/layouts/layoutWorkspace/{layoutWorkspace.tsx,index.ts}
src/modules/application/components/navigations/navigationWorkspace/{navigationWorkspace.tsx,navigationWorkspaceUtils.ts,index.ts}
src/app/create/dao/layout.tsx` → existing `LayoutWizardCreateDao`
- **add** `src/app/create/workspace/layout.tsx` → new `LayoutWizardCreateWorkspace`
  (`src/modules/workspace/components/layoutWizardCreateWorkspace/`, same body as `LayoutWizardCreateDao` with
  `name="app.workspace.layoutWizardCreateWorkspace.name"`)
- **add** `src/app/create/workspace/page.tsx` → `CreateWorkspacePage`
- **add** the workspace route tree, sections at the root and pages of an account under `/account` (routing v2, see
  [workspaceRoutingV2.md](./workspaceRoutingV2.md)):

```
src/app/workspace/
└─ page.tsx                   WorkspaceEntryPage: opens the default workspace, or Getting started
src/app/(workspace)/          route group: every page with the workspace navigation
├─ layout.tsx                 LayoutWorkspace (flag, CMS overrides; LayoutWorkspaceContent: gate, navigation, banner)
├─ not-found.tsx              NotFoundBase, so a 404 keeps the workspace navigation
├─ {overview,todos,proposals,members,assets,transactions}/page.tsx   the sections, aggregated over `scope`
├─ account/[network]/[address]/
│  ├─ layout.tsx              LayoutWorkspaceAccount (account lookup + DAO read)
│  ├─ page.tsx, {overview,todos,proposals,members,assets,transactions}/page.tsx
│  │                          WorkspaceAccountSectionRedirectPage: redirects to /{section}?scope={account}
│  ├─ proposals/[proposalSlug]/page.tsx   WorkspaceProposalDetailsPage (+ generateMetadata)
│  ├─ members/[memberAddress]/page.tsx    WorkspaceAccountMemberDetailsPage
│  ├─ settings/page.tsx       WorkspaceAccountSettingsPage
│  ├─ permissions/page.tsx    WorkspaceAccountPermissionsPage
│  └─ [...segments]/page.tsx  WorkspaceSectionNotFoundPage
└─ workspace/[workspaceId]/settings/page.tsx   WorkspaceAdminPage
src/app/(wizard)/account/[network]/[address]/create/
├─ [pluginAddress]/proposal/{layout,page}.tsx   LayoutWizardCreateWorkspaceProposal, WorkspaceCreateProposalPage
├─ execute/{layout,page}.tsx                    LayoutWizardCreateWorkspaceExecute, WorkspaceCreateExecutePage
└─ transaction/{layout,page}.tsx                LayoutWizardCreateWorkspaceTransaction, WorkspaceCreateTransactionPage
```

The two route groups share `/account/[network]/[address]`: the wizards sit in `(wizard)`, outside the workspace
layout, and their static `create/…` routes win over the `[...segments]` catch-all of `(workspace)`, which catches
`create` alone and any other path below an account. The catch-all keeps such a miss inside the workspace: an
unmatched URL is handled by the root not-found boundary, which renders without the workspace navigation, while a
`notFound()` raised from it reaches `(workspace)/not-found.tsx`. A real page wins over it, being more specific. The
member param is `[memberAddress]`, as a route cannot repeat `[address]`. A URL matching no route at all
(`/workspace/{id}`, `/account/{network}`) gets the root 404.

`useSearchParams` in the shell's client components needs no Suspense boundary because every workspace route renders
dynamically: the flag check in `LayoutWorkspace` reads `headers()`. Keep it there, or the sections, which have no path
params, would be prerendered and fail the build.

`LayoutWizard` is an async server component that resolves a DAO from `params` when present; with no params it
just renders `NavigationWizard` with no DAO, which is what both create flows want.

## Workspace layout

Every page of `(workspace)` is wrapped by `LayoutWorkspace`
(`src/modules/application/components/layouts/layoutWorkspace/`), adapted from the same file on branch 1096. Three
differences, all forced by this branch:

| 1096 | Here |
| --- | --- |
| Server component: `fetchQuery` for the workspace, `prefetchQuery` per account DAO, `HydrationBoundary` | Fetches nothing. The registry is local storage, unreadable during a server render, so there is no query to hydrate |
| `Page.Error` when the workspace lookup fails | No lookup to fail here; the page renders the not-found empty state itself |
| `NavigationWorkspace` receives the resolved `workspace` | Receives the `workspaceId` and resolves the workspace itself with `useWorkspace` on the client |

The workspace is on the query, which a layout cannot read, so `LayoutWorkspaceContent` resolves it on the client like
the gate does (`useWorkspaceUrlParams`) and shows a spinner alone until the default workspace is read. It renders
the navigation beside `WorkspaceGate`, and under the gate `WorkspaceExternalAccountBanner` and the pages' error
boundary, which resets on a `ws` or `scope` change too (`resetKey`), as those keep the pathname. When a real registry lands, the fetch/hydrate shape of 1096 becomes correct
again and this layout should adopt it.

`navigationWorkspaceUtils.buildLinks` builds the section links through `workspaceUrlUtils.getSectionUrl`, carrying `ws`
and `scope` as the URL has them, at orders 100-500: Dashboard, Proposals, Transactions, Assets, Members. Permissions
and Settings follow at orders 600-700 and lead to the pages of the account in scope (`workspaceUrlUtils.getAccountUrl`);
they are hidden on "All accounts", for a scope that names no account, and for an account type without them. Three
are served for some scopes alone (`workspaceSectionScopes`, read through `workspaceUtils.isSectionServed`): proposals
for "All accounts" and a DAO account, permissions for a DAO account, settings for a DAO or a Safe account. Under an
account scope their links appear once the workspace read tells the account type. The map is keyed by
`WorkspaceAccountSection`, the union of `workspaceAccountSections` (one entry per route folder under
`/account/[network]/[address]`, the wizards' `create` included), so a mistyped section fails type-check; it lists only
the restricted ones. It is the single declaration of which account types have which section: the navigation and the
account selector read it, a section page redirects to `/overview` from it (`workspaceAccountInfoUtils.resolveSectionScope`)
and `WorkspaceSectionGuard` 404s an account page or a wizard from it (see "Safe support by route"). For a DAO,
`WorkspaceAccountPermissionsPage` and `WorkspaceAccountSettingsPage` render the DAO pages as is, like the members page;
the links inside them (plugin settings details, automations) still lead to the `/dao/…` routes. For a Safe,
`WorkspaceAccountSettingsPage` renders `WorkspaceSafeSettingsPageClient` (see "Safe support by route").

`navigationWorkspaceUtils.buildWorkspaceLinks` builds the link of the workspace itself — Workspace admin, to
`/workspace/{workspaceId}/settings?scope` — rendered below a divider. Both lists fill the sidebar (from `lg`) and the
navigation dialog (below it); the dialog stays open per location, the pathname with `ws` and `scope`, so picking an
option from its selectors closes it. `NavigationLinksItem` compares the path alone, the query left out, so a link
carrying the selection is active on its page. The account selector closes with an Add account item opening the Add
accounts dialog.

### Assets page

`workspaceAssetsPage` mirrors `daoAssetsPage`: `Page.Main` with the asset list, plus an aside. **One page serves
every scope** — `/assets` on "All accounts" and `/assets?scope={account}` — unlike the account overview, which renders `DaoDashboardPage` as is for a DAO. Delegating to the DAO assets page would read the DAO
finance API instead, which breaks the invariant below and has nothing to show for a Safe.

For the same reason its scope is only validated: every account type has the assets section, so there is nothing to
redirect to. `workspaceAccountInfoUtils.resolveSectionScope` settles whether the account exists and redirects a scope
naming none. That the page
serves a Safe is a claim about its data path, not about what comes back for a Safe (see
[the Safe aggregation gap](#known-gaps)).

**Every scope reads `POST /v2/workspaces/query/assets`** through `WorkspaceAssetList` — the aggregated one over all
accounts, an account over just that one. The page only decides which accounts to send:

```ts
const { scopedAccounts, isPending } = useWorkspaceAccountOptions();
```

Going through one endpoint throughout keeps the single accounts summing to the aggregated view, since both come out
of the same aggregation. Option labels use the same precedence as the overview rows — `metadata.name ?? accounts-API
name ?? truncated address` — so an option and its row never disagree.

Two properties of that lookup are load-bearing:

- **`useWorkspaceAccountOptions` is the single resolver of the scope on the client.** Every account type is an option,
  so `activeOption` is the answer to "which account is this page about" and no page keeps a lookup of its own. It
  resolves through `workspaceUtils.findAccountById`, which matches on network and address rather than on the ID
  string, because a stored ID is checksummed while a URL may carry any casing. The assets, transactions and
  proposals pages used to resolve the route themselves precisely because the option could not be trusted for that;
  the blind spot is now closed in the one place instead of three.
- **Only a URL without `scope` reads as every account.** Pages take `scopedAccounts` from the hook instead of
  deriving the selection themselves, and it is never widened: an account the hook cannot (yet) name scopes the page
  to nothing (see "External accounts" under Account scope).

A workspace holding no account keeps the query disabled, and a disabled query reads as pending, so
`WorkspaceAssetList` resolves the state itself rather than leaving the list on skeletons forever.
`WorkspaceTransactionList` carries the same guard.

**Every account can be selected, a Safe included.** The aggregated option still covers every account and each
account has an option of its own. The Safe's list and totals come from the same endpoint as a DAO's, which is a
different thing from them being populated: see [the Safe aggregation gap](#known-gaps).

#### Transactions page

`workspaceTransactionsPage` is the assets page's twin: one page for every scope, the scope only validated, one
endpoint (`query/transactions`), the account from `useWorkspaceAccountOptions`. Its aside card follows the account
type: a DAO gets the DAO card, a Safe `WorkspaceSafeTransactionsAsideCard`, and "All accounts"
`WorkspaceAllTransactionsAsideCard`. `DispatchPanel` takes the account address as a *DAO* address, so it renders only
beside the DAO card; tests pin this, as the next person to touch a Safe branch will be tempted to open it.

The create action opens the wizard of the account it is for, on the account's path: `create/execute` for a DAO the
wallet can execute on, `create/transaction` for a Safe the wallet owns (`useWorkspaceAccountsExecutePermission`); an
account the wallet cannot act on is dimmed in the select-account dialog. The link carries `ws` and `scope` and the
current page as `returnTo` (see "Wizards" under Account scope).

### Account scope

The workspace and the account selection live on the query, so every URL carries them, and the path says which page
it is (routing v2, option A of [workspaceRoutingV2.md](./workspaceRoutingV2.md)):

| URL | Shows |
| --- | --- |
| `/{section}?ws&scope` | a section, aggregated over the scope: every account without `scope`, one account with it |
| `/account/{network}/{address}/{page}?ws&scope` | a page of one account: a proposal, a member, its settings, its permissions |
| `/account/{network}/{address}/create/…?ws&scope` | a wizard on one account |
| `/account/{network}/{address}[/{section}]` | redirect only, to `/{section or overview}?scope={network}-{address}` |
| `/workspace/{workspaceId}/settings?scope` | the workspace itself |

- **`ws`** is a workspace ID; a URL without it opens the default workspace. **`scope`** is `{network}-{address}`; a URL
  without it is on "All accounts". An account ID is also a DAO ID, so the server resolves an account from the URL
  without reading the registry.
- **The page account and the scope are independent.** An account page names its account on the path and carries the
  scope as it is: opening an account page never changes the scope, and changing the scope never changes the page
  account. The scope changes through the selectors, the account rows of the overview (`/overview?scope={account}`)
  and one link, the threshold row of a Safe's settings page, which opens `/members?scope={safe}`, the only page
  listing that Safe's owners.
- **One URL builder.** Every workspace URL is built by `workspaceUrlUtils` (`getSectionUrl`, `getAccountUrl`,
  `getWorkspacePageUrl`, `withWorkspaceParams`). It carries `ws` and `scope` exactly as the current URL has them: it
  never adds the default `ws` and never normalises either value. Account paths and new scopes use the checksummed
  address (`getAccountUrl`, `buildScope`); `parseScope` checks the shape of a scope, any casing accepted.
- **Reading the URL.** `useWorkspaceUrlParams` returns `ws`, `scope` and the resolved `workspaceId` (the path of a
  workspace page, else `ws`, else the default workspace, read only when the URL names none). Its `ws` is the workspace
  the URL names, the path ID included, so the links of `/workspace/{id}/settings` keep that workspace. Server pages
  read `workspaceUrlUtils.getUrlParams(searchParams)`; a layout cannot read the search parameters at all.
- **Section pages resolve the scope on the server**, with `workspaceAccountInfoUtils.resolveSectionScope(section,
  searchParams)`: no scope reads as "All accounts"; a malformed scope, or one naming an address that is neither a DAO
  nor a Safe, redirects to the same section without it, `ws` and the other parameters kept; a lookup that cannot tell
  throws, for the error boundary; an account type without the section (`/proposals?scope={safe}`) redirects to
  `/overview`, `ws` and `scope` kept. `/overview` and `/members` branch on the result (`WorkspaceAccountOverviewPage`,
  `WorkspaceAccountMembersPage`, a DAO's DAO read and hydrated by `WorkspaceDaoBoundary`); the other sections only
  validate. Each page client is keyed by the scope, so its tabs and filters start over when it changes.
- **Account section redirects are server pages** (`WorkspaceAccountSectionRedirectPage`), not `next.config`
  redirects, so an unknown account is a 404 like on every account page. They are 307s and carry an incoming `ws`,
  adding none.
- **Filters survive.** `useFilterUrlParam` writes with `replaceState` over `window.location.search`, so `ws` and
  `scope` stay on the URL through a filter change.

The shell around the pages:

- **`WorkspaceGate`**, rendered by `LayoutWorkspaceContent` and by each wizard page, resolves the workspace
  (`useWorkspaceUrlParams`), owns its loading lifecycle and provides its ID to the pages below
  (`useCurrentWorkspaceId`), so client pages take no `workspaceId` prop. It also drops, with `router.replace` and the
  rest of the URL kept, what the URL cannot serve: an unknown `ws`, falling back to the default workspace, and a
  `scope` that names no account on the pages the server does not redirect. See "Workspace not found".
- **`useWorkspaceAccountOptions`** returns the options to switch to plus the raw `scope`, read through
  `useWorkspaceUrlParams`. It is a hook and not a context because both of its reads go through React Query, whose
  cache already shares them. An account the scope names but the workspace does not hold is an external option rather
  than an undefined `activeOption` (see "External accounts" below), so what is being *looked at* never silently reads
  as "All accounts". On an account page it is the selector's scope, not the page account.
- **Resets.** Anything that resets on a pathname change also resets on a `ws` or `scope` change, which keeps the
  pathname: the pages' error boundary, the mobile navigation dialog and `TransactionDetailDialog`.

Every account becomes an option, a Safe included. `activeOption` is resolved from the scope through
`workspaceUtils.findAccountById`, so a lowercased address on a shared link still lands on its account instead of
widening the page to the whole workspace under a URL naming one. The selector renders a Safe like the overview rows
do: `metadata.avatar`, falling back to the Safe wallet logo, with `metadata.name ?? accounts-API name ?? truncated
address` as its label. Its DAO branch reaches the same precedence by another route: `useWorkspaceDaos` resolves
`metadata.avatar ?? dao.avatar` into every DAO it returns, so both branches prefer the owner's chosen avatar and
fall back — a Safe to the wallet logo, a DAO to its own. The Safe branch exists only because a Safe has no DAO to
carry its metadata.

`WorkspaceAccountSelector` links every option, each URL built afresh so the filters of the previous scope are dropped:

- on a section page, the same section with the new scope, or `/overview` when the account type lacks it;
- on an account page, the parent section (`workspaceUrlUtils.getPathSection`): a proposal opens `/proposals`, a member
  `/members`, and settings and permissions `/overview`;
- on `/workspace/{id}/settings`, the same page with the new scope.

"All accounts" removes `scope`.

`WorkspaceSelector`, the workspace avatar pill, switches workspace: a dropdown of every stored workspace plus "Create
workspace" and "Import workspace" items. Picking one opens `/overview?ws={id}`: the scope belongs to the previous
workspace, so it is dropped. "Create workspace" passes the current path and query as `returnTo`, so leaving the
wizard lands back there; an import opens the imported workspace's overview. Both selectors head the sidebar (from
`lg`) and the navigation dialog (below it). Below `lg` the bar carries a compact button instead — workspace avatar and
name over the label of the active scope — that opens the dialog, next to the wallet.

#### External accounts

An account the workspace does not hold — a scope from a link shared from another workspace, or the path account of an
account page — is looked up with a single-account `POST /v2/workspaces/query/accounts`. As a scope it becomes an
**external** option (`isExternal: true`), listed last and marked "Not in this workspace" in the selector:

| External account | `activeOption.accountState` | `activeOption.account` | `scopedAccounts` | `isPending` |
| --- | --- | --- | --- | --- |
| Lookup pending | undefined | undefined | `[]` | `true` |
| A DAO or a Safe | `DAO` / `SAFE` | synthesized, checksummed `id` | `[account]` | `false` |
| `unsupported`, or the whole-request 404 | `NOT_FOUND` | undefined | `[]` | `false` |
| `unavailable`, or the lookup fails otherwise | `UNAVAILABLE` | undefined | `[]` | `false` |

The lookup shares its query key with `WorkspaceExternalAccountBanner`, so one of the two finds it cached. The account
is only synthesized once the type is known because `IWorkspaceAccount.type` is required and every consumer branches
on it; until then the label is the truncated address. The state comes from `workspaceUtils.resolveAccountState`, the
rule `workspaceAccountInfoUtils.resolveAccount` applies on the server, so the client and the server agree on what the
account is. The selector reads the DAOs of every option rather than of the workspace accounts, so an external DAO
gets its avatar too.

An external account that is no longer pending and has no `account` has nothing to list, so the assets,
transactions and proposals pages render `WorkspaceAccountStateCard` in place of the list and the aside; its action
opens `/overview` on "All accounts". The proposals page needs it although the server resolved the scope: the client
lookup can still fail where the server one answered, or the reverse. While the lookup is pending, each list stays in
its loading state (`isPending`) rather than showing its empty state.

`WorkspaceExternalAccountBanner`, rendered by the shell above every page the way `BannerDao` is by `LayoutDao`, offers
to add the account being looked at when the workspace does not hold it: the page account on an account page, the
scope anywhere else. It renders once the accounts API places that account as a DAO or a Safe, the same accounts
`validateAccountInfo` lets the create form add: "Add to this workspace", and "Add to another workspace" as a dropdown
of the other workspaces that do not hold it yet (hidden when there is none). Both append the account — checksummed
ID, resolved type — through `addWorkspaceAccount`, then invalidate the workspace list and the target workspace.

- Added to this workspace: the page stays. After the invalidation the account is held and the banner goes.
- Added to another workspace: the same page opens there, only `ws` replaced (`workspaceUrlUtils.withWorkspaceParams`;
  from a workspace's settings page, the other workspace's settings page), so Back returns to where the account was
  added from.
- A failed write (local storage full) replaces the banner message with an error and keeps the actions.
- An account in the `NOT_FOUND` state gets no banner: it can never be added, and the page already says it is not
  found.

#### Wizards

The create-proposal and create-transaction entry points (the proposals and transactions pages) open the wizard of the
picked account under `/account/{network}/{address}/create/…`, carrying `ws` and `scope` and passing the current path
and query as `returnTo`. `useWizardReturnTo` reads it, honouring in-app paths only, and every exit of the wizard
returns there: the close link of `NavigationWizard` and the execute permission guard (`useExecutePermissionCheckGuard`).
Without it, the exit is the proposals or transactions of the wizard's account, `?scope={network}-{address}`, as a
layout cannot read the query. A created Safe transaction opens `/transactions` with the wizard's `ws` and `scope`. The
wizards sit outside the workspace layout, so each page renders `WorkspaceGate` itself, and a wizard the account type
lacks is a 404 (`WorkspaceSectionGuard` in its layout).

The aside is `WorkspaceAssetsAsideCard`, a router over one card per account type: `WorkspaceDaoAssetsAsideCard` for
a DAO account, `WorkspaceSafeAssetsAsideCard` for a Safe, and `WorkspaceAllAssetsAsideCard` for "All accounts" and for
anything without a card of its own.

`WorkspaceAllAssetsAsideCard` is fed `totalAmountUsd`, `totalRecords` and `spamCount` from the response for the
selected accounts; it shares its query key with the list, so the totals cost no extra request.
`WorkspaceDaoAssetsAsideCard` reads the DAO (an account ID *is* the DAO ID, so the query is the DAO pages' own) and
hands it to `DaoFilterAsideCard` with a synthesised `isParent: true` option, i.e. a selected DAO shows the DAO assets
page's card. Two consequences to keep in mind:

- its content is **gated by the `linkedAccount` flag** (`defaultValue: false`, `local: true`), exactly as on the
  DAO page: enabled it shows the description, the stats it is handed, the chain/address list and the Octav link;
  disabled `DaoInfoAside` falls back to `FinanceDetailsList` and drops the stats. Inherited behaviour, not
  introduced here.
- its total value comes from `dao.metrics.tvlUSD`, an indexed DAO metric, while the aggregated card sums
  `totalAmountUsd` over the returned selection. Different quantities, so a selected DAO and the aggregated view can
  legitimately disagree; only the token count comes from the same aggregation on both.

The rows **reuse `AssetListItem` unchanged**: the backend projects the same nested `token` (network and address
included), so a workspace asset satisfies `IAsset`. `allocations` is modelled but unused — with a DAO
account selected "which account holds this" is already answered by the selection.

Two details that do not transfer from the DAO page:

- `getNextPageParam` must bump **`body.pagination.page`**; the inherited `AragonBackendService.getNextPageParams`
  only knows `queryParams`, so `workspaceQueryService.getNextBodyPageParams` replaces it. It is generic over the
  response and params, so every workspace list endpoint can reuse it.
- `useAssetListData` is DAO-specific (it hardcodes `useAssetList` and reads `queryParams.pageSize`), so the
  aggregated list has its own `useWorkspaceAssetListData`. The amount/`priceUsd` derivation both need was extracted
  into `finance/utils/assetUtils.normalizeAsset`, so the two views cannot show a different price for one token.

#### Coverage

The rule lives in `workspaceCoverageUtils` and is shared by every list that reads coverage, because the blunt
`partial` flag cannot tell a failed read from a Safe: three questions, three predicates.

| Predicate | True for | Drives |
| --- | --- | --- |
| `hasUnreadableAccounts` | `unavailable` | "this list is incomplete" warnings |
| `hasIncompleteCount` | `unavailable` or `partial` | the `N+` lower bound on a count |
| `getUnreadableAccounts` | the `unavailable` entries | the count in the warning's copy |

`unverified` triggers none of them. It is the permanent state of every non-indexed account (so every Safe) and says
the history is not guaranteed complete, not that something was left unread; warning about it would leave the banner
on forever and teach readers to ignore it. `unsupported` triggers none either. The assets list, the transactions
list and the aggregated transactions aside card apply it. **The three members call sites still read `partial`**
(the list's warning, the aside's `N+`, and the member-details redirect guard). Safe owners do reach the members
endpoint, and sandbox returned `partial: false` for the Safe checked (2026-10-28, sandbox only). Moving these call
sites to the narrower predicates is open.

`coverage` is surfaced as an `AlertCard` above the list when an account is unreadable — an actual failed read — and
the empty state then says the assets could not be loaded rather than that there are none.

An account scope gets its own copy (`unavailable.descriptionSingle`): the scope *is* the account, so counting
"1 of the accounts could not be read" would only raise the question of which one.

Nothing is prefetched: the asset queries need the account list, which only exists in the local-storage registry.

### Proposals page

`/proposals` is one page for every scope, `workspaceProposalsPage`, as on the assets and transactions pages. **Only
DAO accounts take part** — Safes have no indexed proposals. "All accounts" therefore sends only the DAO accounts, and a
scope naming a Safe never renders: `resolveSectionScope` redirects it to `/overview?scope={safe}` (see below).

Every scope reads `POST /v2/workspaces/query/proposals` through `workspaceQueryService.getProposalList`, so an
account sums into the aggregated view. `DaoProposalList` is deliberately **not** reused for an account scope, as an
earlier draft of this page did: the process strip is rebuilt on the workspace endpoint by
`useWorkspaceProposalTabs`, which is what lets one component serve both scopes. Two filters of the DAO page's list
have no equivalent on the workspace endpoint and are therefore gone from the group tab: `onlyActive` (which means
*only currently installed plugins*, not *active proposals*) and `includeLinkedAccounts` — the account scope is
explicit and never expands a DAO into its linked accounts.

#### The scope

`workspaceProposalsPageClient` reads `scopedAccounts`, which the hook resolves from the `scope` by network and
address and so accepts any casing, and keeps its DAO accounts. Only a DAO account becomes the scope; a Safe is
redirected on the server before the content renders, so the DAO narrowing below is never asked about one.

Four questions look like one and are not. Keeping them apart is what the predicates below are for:

| Question | Predicate | Where |
| --- | --- | --- |
| Would the row tag and the tab label repeat themselves? | one account contributing them | `workspaceProposalListDefault`, `useWorkspaceProposalTabs`, `workspaceMemberList` |
| How does the page present itself in its empty and error copy? | the scope names an account (`isAccountScoped`) | `useWorkspaceProposalListData` |
| What does the aside card describe? | the process the list is narrowed to, else the scope | `useWorkspaceProposalTabs`, `workspaceProposalsAsideCard` |
| Is there exactly one DAO to subscribe to? | the DAO of a selected process, else the only account in view | `workspaceProposalsPageClient` |

Only the second one is a question about the route. The aside is a question about the **list**: it describes what
is on screen, which is why a route naming no account can still be described by a process card.

A workspace holding a single DAO is where they come apart: on its aggregated route the rows are untagged and the
tabs unlabelled, because repeating one name on every row says nothing; the copy still speaks of the workspace,
because that is the route the reader is on, while the aside describes the lone process the list has narrowed
itself to; and the Telegram card does appear, because there is exactly one DAO in view to subscribe to.

#### Tabs

`useWorkspaceProposalTabs` builds one tab per visible process of every account in view, grouped by account. The
list renders the strip and the page hands the selected tab to the aside card, so both come from one derivation.
The hook reads `useSearchParams` directly rather than going through `useFilterUrlParam`, which would keep a copy of
the selection in state: every reader is then a pure function of the URL and the accounts, and two of them cannot
come to name different tabs. The `PluginFilterComponent` of the list is the single writer of `?proposals=`, and an
unknown parameter resolves to no tab, which is what the group tab stands for.

The strip needs more than one process **and** the CMS overrides, since a tab offered before they land may be one
the CMS hides. Below two processes there is no strip at all: the unfiltered list already shows only that process's
proposals.

With no strip there is still a selection to report, and **what the list has narrowed itself to decides it** —
one account in view holding one process. The list then *is* that process, so `activeTab` is it and the aside
shows `WorkspaceProcessProposalsAsideCard`. This is the DAO page's own rule: `useDaoPlugins` adds its group
filter only above one plugin, so a single-process DAO lands on that process and gets `DaoPluginInfo` on its
aside. The card kind therefore depends on the process count, there as here.

It follows that the aside can describe a process under a route that names none — the aggregated route of a
workspace holding a single DAO. The aggregated route shows
exactly that process's proposals, so the card is accurate about what is on screen, which is the only thing it
claims to be. Across several accounts the list keeps aggregating all of them unfiltered, so a lone visible process
would describe only part of the screen: `activeTab` stays undefined there and the scope's own card stands.

That only holds while the single account in view holds the single process. Across several accounts the list keeps
aggregating all of them unfiltered, so one visible process describes only part of what is on screen and the
aggregated card stands instead. `useWorkspaceMemberTabs` needs no such guard: a lone body earns a strip as soon as
another account contributes members, so reaching its no-strip branch already means one account and one body.

Three decisions worth keeping:

- **The embedded `dao` is not an `IDao`.** The backend's `daoInfo` projection carries only `{ address, name,
  description, avatar, links }` — **no `plugins`** — and `proposalUtils.getProposalSlug` resolves the plugin out of
  `dao.plugins` to build a slug, without which `getProposalUrl` returns `undefined`. So the embedded metadata names
  a row (via the `tag` prop) while `useWorkspaceDaos` reads the real DAOs with `useQueries` to make rows linkable.
- **Rows wait for those DAOs.** `useWorkspaceProposalListData` forces `initialLoading` while any DAO read is
  pending, because `getDisplayTitle` falls back to the slug: rendering early would show an untitled proposal blank
  and then pop in, with links appearing late. A DAO that fails to read drops its rows rather than half-rendering.
- **`pending` and `coverage` are not modelled.** `pending` is the queued-Safe-transaction block (per the client's doc comments, never observed), which this page
  does not show. And with DAO-only accounts the backend hardcodes every selected account's coverage to `available`
  — the only entries that can report a problem describe process Safes, i.e. exactly the `pending` data that is not
  displayed. Warning on `partial` would flag data the user cannot see. `metadata.totalRecords` counts `data` only,
  so pagination stays correct without them.

#### Aside

`WorkspaceProposalsAsideCard` dispatches over three cards, and a **selected process wins over the scope** — the
same swap `daoProposalsPageClient` makes between `ProposalListStats` and `DaoPluginInfo`. It applies under either
scope, since a process tab names one account whether or not the route does:

- `WorkspaceProcessProposalsAsideCard` — a process is selected. `DaoPluginInfo` on the tab's account, which is
  already a DAO ID.
- `WorkspaceDaoProposalsAsideCard` — the route names a DAO account and more than one process is in view. The DAO
  page's `ProposalListStats`, read off
  the DAO's own endpoints, which is where the stats the aggregated card has to omit come from. It costs two
  requests of its own, so an account scope makes three proposal requests where the DAO page makes two: there the
  stats share the list's query key, which cannot happen across two endpoints. It runs **without** `onlyActive`,
  unlike the DAO page's group tab — the workspace endpoint has no such filter, so asking for it would make the
  total read lower than the rows the list pages through beside it.
- `WorkspaceAllProposalsAsideCard` — anything else, as long as no process is selected:
  with one DAO in view holding one process, the bullet above wins even here, the list being that process. Total,
  DAO count and most recent, all free from the response it shares with the list. "Executed" is omitted there: it
  needs a second full request, which per the client's doc comments also re-triggers the backend's Safe-queue reads
  — that second cost is asserted from those comments and never observed, like the `pending` block it belongs to,
  but the request itself is reason enough.

`TelegramSubscriptionCard` sits below the card whenever exactly one DAO is in view, since a subscription is bound
to a single DAO.

The "New proposal" action asks for the account first (`WorkspaceSelectAccountDialog`) and then for the process
(`SelectPluginDialog`), skipping the account step when the scope already names one — the plugin dialog is then
not stacked and offers no back action, there being nothing underneath to go back to. Creating a proposal stays a
single-DAO act: the per-DAO permission check runs through one `usePermissionCheckGuard` instance whose `check` is
called with the DAO and plugin of the selection, and the flow then opens the workspace create-proposal wizard of that
account (`/account/{network}/{address}/create/{plugin}/proposal`, see "Wizards" under Account scope).

#### Details page

`/account/{network}/{address}/proposals/{proposalSlug}` is `WorkspaceProposalDetailsPage`, which renders
`DaoProposalDetailsPage` unchanged behind `WorkspaceSectionGuard` (as the proposals section, so a Safe 404s) and only
adapts the route parameters — the same shape `WorkspaceAccountMemberDetailsPage` uses. The adaptation is free:
`resolveDaoId` returns `` `${network}-${addressOrEns}` `` for a plain address with no request, the account ID the
layout read.

Metadata is adapted rather than dropped. `generateProposalMetadata` cannot be re-exported as it stands — it
destructures `{ proposalSlug, addressOrEns, network }`, and this route names the address `address` — so
`workspaceMetadataUtils.generateProposalMetadata` renames it and delegates. It sits in
`modules/workspace/utils/workspaceMetadataUtils/`, beside the module's other utils and matching
`governanceMetadataUtils`, rather than in the route file: no `page.tsx` here is tested, and this adaptation is
worth covering. Its card names the DAO rather than the workspace, which is correct: a proposal lives on the DAO.

It carries the `workspaces` flag gate of its own. Next resolves metadata independently of the page, so the page's
`notFound()` does not stop it: without the gate a probe of the URL would read the proposal and the DAO from the
backend for a feature that does not exist yet, and could title the 404 document with a real proposal.

Both proposals lists link into it. `workspaceProposalListDefault` builds
``workspaceUrlUtils.getAccountUrl({ network, address }, `proposals/${slug}`, { ws, scope })`` per row and passes it as
the `href` of `DaoProposalListDefaultItem` / `SppProposalListItem`, which default to `proposalUtils.getProposalUrl`
so the DAO pages are unaffected. The account comes from the proposal's own DAO, while `ws` and `scope` stay as the
list has them: a proposal opened from "All accounts" keeps "All accounts" selected. A proposal whose plugin cannot be
resolved has no slug, so it gets no href and the row renders unlinked.

### Safe support by route

A Safe has no proposals and no permissions, and will not get them. Which account types have which section or page is
declared once, in `workspaceSectionScopes` (`workspaceUtils.ts`), and read through `workspaceUtils.isSectionServed`
by the navigation, the account selector, `resolveSectionScope` and `WorkspaceSectionGuard`. A test fails when a route
folder under `/account/[network]/[address]`, in either route group, is missing from `workspaceAccountSections`. The
table says what a Safe gets; `workspaceSectionScopes` decides whether it gets the route at all.

| URL | What a Safe gets | Decided by |
| --- | --- | --- |
| `/assets`, `/transactions` | included in the selection | client (`scopedAccounts`) |
| `/members` | its owners are in the list (sandbox, 2026-10-28; see Known gaps) | client |
| `/proposals` | excluded from the request: DAO proposals only | client DAO filter |
| `/overview` | listed with the DAOs; the to-do list reads its queue when the wallet owns it | — |
| `/todos` | its queued transactions the wallet still has to sign, beside the proposals to vote on | backend (`query/todo`) |
| `/todos?scope={safe}` | the same rows, narrowed to the Safe | backend (`query/todo`) |
| `/assets?scope={safe}` | list and aside describe the Safe | client |
| `/transactions?scope={safe}` | the same; the create action opens the Safe transaction wizard when the wallet owns the Safe; the dispatch panel is DAO-only | client |
| `/overview?scope={safe}` | the Safe dashboard (threshold, owners, nonce, pending transactions, previews) | page `switch` |
| `/members?scope={safe}` | its owners, settings in the aside | page `switch` |
| `/proposals?scope={safe}` | redirect to `/overview?scope={safe}` | `resolveSectionScope` |
| `/account/{network}/{safe}/members/{address}` | 404, as every account page a Safe lacks | page `switch` |
| `/account/{network}/{safe}/settings` | read-only account and governance details | page `switch` |
| `/account/{network}/{safe}/proposals/{slug}`, `…/permissions`, `…/create/execute`, `…/create/{plugin}/proposal` | 404 | `WorkspaceSectionGuard` |
| `/account/{network}/{safe}/create/transaction` | the Safe transaction wizard (a DAO 404s here) | `WorkspaceSectionGuard` |

- **A Safe is an account option on every section.** Where it lacks the section, the option links to `/overview`; a
  URL that gets there anyway is redirected by `resolveSectionScope`. An account page or a wizard the type lacks is a
  404 instead: its account is a required path param, so there is no other page to fall back to.
- **`/proposals?scope={safe}` is redirected although the page needs no DAO.** The page keeps DAO accounts only, so a
  Safe would get an empty "no proposals" list.

#### Account existence and the account lookup

An account page goes through these steps on the server, then the client:

| # | Where | What happens |
| --- | --- | --- |
| 1 | `LayoutWorkspaceAccount` | `notFound()` for a malformed path account (`isValidAccountId`: invalid network or address), before any request |
| 2 | `LayoutWorkspaceAccount` → `resolveAccountType` | one `POST query/accounts` lookup, read as below, in parallel with the DAO read; a DAO whose DAO read fails throws |
| 3 | `WorkspaceSectionGuard` | proposal details, permissions, wizards: 404 when the type lacks the page |
| 4 | page `switch` | member details, settings: Safe branch or DAO branch, exhaustive (`satisfies never`) |

A section page resolves its `scope` through the same cached lookup (`resolveSectionScope`), with redirects in place
of the 404s (see Account scope); `/overview` and `/members` then switch on the type, and the client re-resolves an
external scope (`useWorkspaceAccountOptions`) and stays loading on `isPending`. The account section redirect pages
(`WorkspaceAccountSectionRedirectPage`) 404 an unknown account before redirecting.

`workspaceAccountInfoUtils.resolveAccount` reads the lookup through `workspaceUtils.resolveAccountState`, the rule the
client's external option uses too; `resolveAccountType` turns the state into the route outcome:

| Lookup | `WorkspaceAccountState` | Account page | Section page (`scope`) |
| --- | --- | --- | --- |
| DAO, available | `DAO` | renders | renders |
| Safe, available | `SAFE` | renders | renders |
| malformed ID (no request sent), `unsupported`, or the whole-request 404 (see Known gaps) | `NOT_FOUND` | `notFound()`: workspace not-found page, navigation kept | redirect without `scope` |
| `unavailable`, request failed, empty answer, or type `unknown` | `UNAVAILABLE` / undefined | throws: the shell's error boundary renders `ErrorFeedback`, navigation kept | throws, likewise |

- **Why the layout throws.** Layout and page render in parallel, so a layout cannot replace its page with a state of
  its own, but a throwing layout is discarded with its page. Rendering a page without a type would send a Safe down
  its DAO branch.
- **Cost.** A transient lookup failure fails the page with the generic error: no workspace `error.tsx` exists and
  production strips server error messages.
- **One request.** `resolveAccount` is wrapped in React `cache` (Next.js does not memoize a POST), so the layout, the
  guard and the pages share one lookup, and none for a malformed ID: the pages render beside the layout's 404 and
  would otherwise each send one. It is not hydrated: the navigation creates that query before the layout's
  `HydrationBoundary`, so the clients wait on `isPending` instead.
- **New account types.** `getAccountType` maps through a full `Record` and the pages switch exhaustively, so a new
  type is a type error wherever it needs handling.

#### What's left

| Item | Today | Possible fix |
| --- | --- | --- |
| Miscased account address (wrong EIP-55 checksum) | the backend answers 400, so the page shows the generic error, even for a real DAO or Safe | redirect to the checksummed URL in `proxyUtils` (see Known gaps) |
| Account page for an address that is neither a DAO nor a Safe | the generic "Page not found", whose action leaves the workspace | make `(workspace)/not-found.tsx` a client component: when the path names an account the client cannot place, render "Account not found" linking to every account, else `NotFoundBase`. It must ask the lookup rather than the params, as the `[...segments]` catch-all 404s under valid accounts too |
| Transient lookup failure | generic error on the page | accepted: one check in the layout over per-page messages |
| Members page, external account | no `WorkspaceAccountStateCard` when the client lookup fails | see Known gaps |
| DAO pages rendered under workspace routes | some still redirect client-side with `RedirectToUrl` | server `redirect()`, follow-up PR |

### Safe tracking

The backend aggregates the assets and transactions of a Safe only once it *tracks* it, and the registry lives in the
browser, so the backend never sees a Safe being added to a workspace. `WorkspaceGate` therefore asks it to track the
Safes of the loaded workspace (`useTrackWorkspaceSafes` → `POST /v2/workspaces/track`), whichever way the workspace
came to hold them: created, imported, added to, a demo, or a registry from before this existed.

- **Once per session per set of Safes.** The call is a query keyed on the workspace's Safes, cached for good and never
  refetched on focus, reconnect or remount. Every write to the accounts invalidates the workspace, so adding a Safe
  changes the set and asks again at once; the Safes already tracked answer `tracked` at no cost.
- **Idempotent on the backend.** It registers a Safe it does not track yet, which queues its first sync, and repairs
  one whose first sync never finished. Its contract: `docs/safeWorkspaceRegistration.md` in `app-backend`.
- **Re-asked only when the backend says so.** A Safe answered `deferred` (the backend's hourly registration cap) or
  `unavailable` with a `retryAfter` is asked about again after that wait, never sooner than a minute, plus a random
  delay of up to 5 minutes drawn once per page: a deferred Safe is told to come back at the top of the hour, and the
  delay keeps every deferred page from racing for the new slots at the same second.
- **Never in the way.** Nothing renders from it, and a failed request is dropped until the next session, which also
  covers a backend without the endpoint.

While its first sync runs - usually minutes - a Safe has no rows yet and its coverage is `unverified`, which no list
warns about. The account lookup tells that state apart, per list (`useWorkspaceSyncingSafes`, reading the same
request as `useWorkspaceAccountOptions` through `useWorkspaceAccountInfos`): a Safe the backend `tracked` is syncing
for the asset list until its `assetsIndexed` is set (every balance stored), and for the transaction list until it is
`indexed`, which waits for the history backfill. The backend reports asset coverage the same way, so a stalled
backfill (Safe API 404, budget) leaves the assets complete and only the transactions syncing. For such a Safe:

- the asset and transaction lists say its rows are on the way (`workspaceAssetList.syncing`,
  `workspaceTransactionList.syncing`), single-account copy naming the Safe;
- the asset card of a single Safe shows its totals as unknown (`-`) rather than `$0`;
- those lists, and the lookup itself, are read again every 30 s until the Safe is synced for that list, so the rows
  appear without a reload; the list is read once more when it turns synced. A Safe still syncing 15 minutes after
  the page first saw it syncing is late - the backend retries a stalled transfer crawl after 1, 5 and 15 minutes, and
  repairs on the next open at most daily - so the hint says it is taking longer than usual
  (`syncing.delayedDescription*`) and the reads slow down to every 5 minutes, which still picks up a retry or repair
  without a reload. A Safe registered while the page is open (added from it, or let in once the backend's hourly cap
  allows) gets 15 minutes of its own, and the fast reads go on while any syncing Safe of the selection is within its
  window.

A registration answered by `/track` invalidates the account lookup, which may have been read before it, so the
syncing state shows at once.

### Dashboard page

`/overview?scope={account}` serves a DAO and a Safe. `WorkspaceDetailsPage` resolves the scope
(`workspaceAccountInfoUtils.resolveSectionScope`) and hands the account to `WorkspaceAccountOverviewPage`, which
renders `WorkspaceSafeDashboardPageClient` for a Safe and the DAO dashboard otherwise, its DAO read and hydrated by
`WorkspaceDaoBoundary`, like the members section.

The Safe dashboard mirrors the DAO one:

- **Header** — the option's label as the title with the account's avatar (the Safe icon by default), and the
  threshold, owners and nonce of the Safe as stats, those of the Safe account page.
- **Pending transactions**, in place of the proposals — `SafePendingTransactionList`, the live queue of the Safe
  service with its Review and Safe app links, as on the Safe account page. Where the Safe service does not serve the
  network the section says so, and the stats are left out; the rest of the page reads the workspace endpoints and
  still renders.
- **Members** and **Assets** — `WorkspaceMemberList` and `WorkspaceAssetList` on the account, 6 owners and 3 assets
  as on the DAO dashboard, with their pagination hidden (`hidePagination`) and a "View all" link to `/members` and
  `/assets` of the same scope.
- **Aside** — `WorkspaceSafeAsideCard`, the card of the transactions and assets pages (description, chain, address
  linked to the Safe app, Octav), without stats since the header states them.

### Settings page

`/account/{network}/{address}/settings` serves a DAO and a Safe; "All accounts" has no settings link.
`WorkspaceAccountSettingsPage`
reads the account type (`workspaceAccountInfoUtils.resolveAccountType`), renders
`WorkspaceSafeSettingsPageClient` for a Safe and the DAO settings page otherwise, like the members routes.

The Safe page mirrors the DAO one, read-only and without actions (no Edit: a Safe is configured in the Safe app, and
its workspace name, description and avatar are edited on the workspace settings page):

- **Account** — the rows `DaoHierarchy` states a DAO with: the blockchain and the address, each with "Not
  changeable" under it (the address standing where a DAO's ENS name would, linked to the Safe app with a copy
  button), and the description when the workspace stores one. Like the DAO section, it names no account: the
  workspace name and avatar of the Safe show in the account selector.
- **Governance** — threshold, current nonce, guard and modules, the rows of the Safe account page
  (`safeSettingsUtils`). The threshold links to `/members?scope={safe}` (`ws` kept), which lists the owners, whatever
  scope the reader is on: the one link outside the selectors that changes the scope (see Account scope). The account,
  description included, is read from the workspace (`useCurrentWorkspaceId`), not from the scope. When the Safe
  service does not cover the network or the read fails, the section says the configuration could not be loaded and
  the account section still renders.
- **Contracts** (aside) — the Safe address with its version and Safe app link, as `DaoVersionInfo` states a DAO's
  contracts.

### Members page

`/members` is one route for every scope. `WorkspaceMembersPage` resolves the scope: on "All accounts" and for a Safe
it renders this page (for a Safe, through `WorkspaceAccountMembersPage`, narrowed to that account), and for a DAO the
DAO members page, an account ID being a DAO ID. The accounts in view are all of them, not just the DAOs, since Safe accounts take part here, unlike
proposals, their owners being members of the workspace.

`WorkspaceMembersPageClient` reads no workspace of its own: the list, the tabs and the aside all take
`scopedAccounts` from `useWorkspaceAccountOptions`, as the assets, transactions and proposals pages do. A Safe the
workspace does not hold is therefore scoped to that Safe alone once the external lookup resolves; it used to fall
back to every account of the workspace, listing the whole workspace under a URL naming one Safe. Like those pages, it
hands `isPending` to the list, which stays loading meanwhile; unlike them, it does not render
`WorkspaceAccountStateCard` (see Known gaps). That premise is **verified on sandbox, 2026-10-28**:
`query/members` returns the owners of a Safe account with `source: "safe"`. Sandbox only, like the other findings.

`useWorkspaceMemberTabs` is the counterpart of `useWorkspaceProposalTabs` and follows the same rules: one tab per
visible body of every account and one per Safe account, read by the list that renders the strip and by the page that hands the selected tab
to the aside, derived from the URL alone so no two readers can disagree, with the list's `PluginFilterComponent`
the single writer of `?members=`. A Safe account's tab ID is `${network}-${daoUtils.getPluginTabId(...)}`, like a
body's, so a Safe that is only a body has one tab and a Safe that is also an account has two. Sub-plugins are included, as `DaoMemberListContainer` does: a body nested in a
process holds members of its own. The strip's threshold differs from the proposals one — a single body earns a
strip when another account contributes members without a tab (an unreadable DAO or one whose bodies are all
hidden), because the group tab then shows more than the lone body tab does.

`WorkspaceMembersAsideCard` dispatches like its proposals equivalent on the active tab's `kind`, a selected tab winning
over the aggregate:

- `WorkspaceSafeMembersAsideCard` — a Safe account tab. `SafeSettingsDetails`: the Safe (address, Safe app link,
  version), Threshold and Current nonce rows of the Safe body card, with no stats, description or Octav link. Titled
  by the tab's label, which is the option's label (`metadata.name ?? accounts-API name ?? truncated address`), so an
  unnamed Safe is titled by its truncated address with no "Safe" prefix.
- `WorkspaceBodyMembersAsideCard` — a body is selected, or a single body covers the whole list. The
  `SETTINGS_PLUGIN_INFO` slot of the tab's body, with `DaoPluginInfo` (`type=BODY`, on the tab's account) as the
  fallback, the swap `daoMembersPageClient` makes. That page also renders a `GOVERNANCE_MEMBER_PANEL` slot component below the
  card; it is left out here, those panels being plugin-specific and written for the DAO page's own context.
- `WorkspaceAllMembersAsideCard` — anything else. Total and account count, out of the response it shares with the
  list. The total reads as a lower bound (`12+`) when the response is `partial`, since an unread account's members
  are missing from it and the list flags the same gap.

#### Safe member details

A Safe account's members page lists its owners only, and a DAO holding the Safe as a body lists the same owners under
that body's tab. The two link differently, by decision:

- **Owner of a Safe account** — links to the block explorer, as `SafeOwnerList` on `/safe/{network}/{address}`
  does, and so do the Safe-only rows of the aggregated page, which already did. There is no in-app details page for
  a Safe owner: `DaoMemberDetailsPage` reads a DAO and reports body-scoped data (voting power, delegations, votes,
  proposals) that a standalone Safe does not have. `/account/{network}/{safe}/members/{address}` is a 404, like any
  account page an account type lacks; a member a DAO does not have redirects to `/members`, `ws` and `scope` kept.
- **Member of a Safe body of a DAO** — opens `DaoMemberDetailsPage` on that body, like a member of any other body.
  Member links name the body by its tab ID (`getPluginTabId`), the only body ID on the member routes. The backend
  reports a Safe's owners under the Safe account only, never under the DAO holding it as a body, and the Safe body
  tab and the Safe account tab send the same filters. The body tab therefore names its DAO account
  (`bodyAccountId`), and only under it does `WorkspaceMemberListDefault` read a Safe-account membership as a
  membership of that body. On the Safe account's tab and on the group tab the same owner is the owner of a
  standalone Safe, and links to the block explorer.

**Later:** a Safe owner may get an in-app page, either a dedicated Safe member page or `DaoMemberDetailsPage` made
agnostic of the account type (DAO or Safe), keeping only the sections that apply to the account. Either one would
replace the explorer links of the Safe account members page and of the Safe-only rows of the aggregated page.

### Overview page

`workspaceDetailsPageClient` composes the standard page primitives, matching the DAO pages:

- `Page.Header` — workspace avatar, name, description and `stats` for the account and target counts.
- `Page.Main` → `Page.MainSection` for the To-dos first (see below, skipped for a workspace without accounts), then
  for Accounts, and for Targets only when the workspace has any.
- `Page.Aside` → `Page.AsideCard` for the workspace resources, when present.

#### To-do list

The To-dos section sits above the accounts and lists what the **connected wallet** can still act on across the
whole workspace: the active proposals it can vote on and has not voted on, and the queued Safe transactions it can
sign and has not signed, proposals first. The overview previews them (`WorkspaceTodoPreview`) and the to-dos page
lists them all (`WorkspaceTodoList`). Both read the to-dos and their states from `useWorkspaceTodoListData`, so
they tell the same story: to-dos belong to the wallet, so without one the empty state asks to connect it (opening
the connect dialog) rather than vanishing, and when nothing is waiting it says so, so a member learns that nobody
is waiting on them.

Neither surface acts in place: a to-do leads to where it is acted on, the proposal page of its account for a vote
and, for a signature, that transaction among the transactions of the scope. Both keep `ws` and `scope`.

The preview is one card of compact rows (`WorkspaceTodoPreviewItem`), each with the button leading there. A
proposal row reads "`SLUG · title` / Vote · ends in 5 days" with a primary Vote button; a Safe row reads "Safe
transaction #nonce / Sign · Treasury · 1 of 2 signatures" with a secondary Sign button. It shows the first 3 to-dos
and, when there are more, "View all" leads to `/todos` (`ws` kept).

The to-dos page (`WorkspaceTodosPage`) is a data list like the other workspace lists (`DataListRoot` /
`DataListContainer`), paginated, with the counts by kind on its aside (`WorkspaceTodosAsideCard`, read under the
list's query, hidden without a wallet). Both kinds are one data-list item (`WorkspaceTodoListItem`), the row itself
being the link. A proposal row reads "`title` `SLUG` / 5 days left" (the
deadline worded as the proposal rows word it), tagged "Vote", and links to the proposal page of its account. A Safe
row is titled as on the transactions page, "`Treasury Safe` `TS-12` / 1 of 2 signatures", tagged "Sign", and links
to the transactions of the scope, which hold it (`workspaceTransactionUtils.getSafeTransactionUrl`): the URL names
it by its hash (`safetx`), and `WorkspaceTransactionList` expands the row of that hash on arrival, as long as it is
among the loaded rows, which the queued transactions are since they come first.

The rows of the page are laid out by `WorkspaceListItemSummary` (avatar, title and identifier, description, value or
tag), the same summary that heads the rows of `WorkspaceTransactionList`, so the workspace lists read alike and a
long title is truncated the same way everywhere: on one line, its identifier kept. The avatar of every row, the
preview's included, is `WorkspaceAccountAvatar`, shared with the account rows; what the two kinds of row derive
alike (the link of a proposal, the signatures a transaction needs) comes from `workspaceTodoUtils`.

The page has no filter of its own; it is a section like the others, served for every scope, so a `scope` narrows it
to that account. The navigation is three labelled groups
(`INavigationLinkGroup`): "Inbox" with the "To-dos" link, shown only while a wallet is connected and badged with the
number waiting in the account scope it opens (`navigationWorkspaceUtils.buildInboxLinks`; the count comes from the
same query as the to-dos page and the overview, so it costs no extra request); the sections of the scope under the workspace name; and "Workspace" with the
Workspace admin link.

Eligibility is computed by the backend. `useWorkspaceTodoData` posts the accounts and the wallet address to
`query/todo` (`useWorkspaceTodo`), which answers from its stored rows: the wallet's plugin memberships across the DAO
accounts, the open proposals of those plugins inside their vote window (a process proposal through the bodies of its
current stage and their sub-proposals), minus the ones the wallet voted on; and the live queued transactions of the
Safe accounts the wallet owns, minus the ones it confirmed, each with the Safe's current nonce, threshold and
version. Both lists are capped at 50, proposals newest first, each carrying the `voteEndDate` the wallet's window
closes at (the current stage's end for a process proposal). The hook then settles two things the endpoint
cannot: the process plugin's `GOVERNANCE_PROCESS_PROPOSAL_STATUS` slot has the final word on "active"
(`workspaceTodoUtils.getProposalStatus`), so a proposal kept for its open window but no longer active (one already
approved, say) drops out; and each proposal is paired with its real DAO through `useWorkspaceDaos`, which the rows
need for their link and title. It returns both kinds as one list (`todos`, each item typed by `WorkspaceTodoType`).
A Safe the backend could not read is reported through the coverage and warned about above the rows
(`hasUnreadableAccounts`); the other accounts stay listed.

Each account renders as a `WorkspaceAccountItem`. The **type tag comes from the registry**, not from a lookup: it
was resolved at creation time and decides which APIs the workspace pages query, so the row keeps showing it even
when the lookup fails. Names are resolved with one batched `useWorkspaceAccounts` call, because the registry does
not store the DAO name — and the account metadata name wins over it, being what the workspace owner chose to call
the account.

`WorkspaceAccountAvatar` takes the account's `network` and passes `NetworkBadge` (`shared/components/networkBadge`)
as the kit `Avatar` badge: the network logo, named and titled by the network (some rows show the network in text,
the selector's rows don't). The kit sizes the badge from the avatar size; any avatar can take one the same way.
Badged: these rows, the rows of `WorkspaceSelectAccountDialogItem` (the Add accounts and Getting started selector,
and the "Select an account" dialog of new proposals and transactions) and the account rows of the
`WorkspaceAccountSelector` dropdown. Not badged: the selector trigger, its avatar stack and the to-do rows; an
external account the selector has not resolved yet shows its label's initials, unbadged.

### Workspace not found

The registry lives on one device, so a shared link usually names a workspace the reader does not have.
`WorkspaceGate` splits `AragonBackendServiceError.notFoundCode` from every other failure, which keeps the generic
`Page.Error`, and branches on where the URL names the workspace:

| Named by | State |
| --- | --- |
| `ws` (a section, an account page, a wizard) | dropped with `router.replace`, the other parameters kept, so Back skips the dead link; the same page opens in the default workspace, a spinner meanwhile |
| the path, `/workspace/{id}/settings` | `WorkspaceGateNotFound`: "Go to my workspaces" (the `/workspace` entry route) and "Create workspace" |

- `WorkspaceGateNotFound` renders in the gate rather than through `notFound()`: `NotFoundBase` is generic ("Explore
  DAOs"), and the check runs on the client, so the status stays 200 either way.
- The default workspace always exists: the gate ensures it before any of its states shows (see Registry).
- A `scope` the default workspace does not hold renders as an external option (see "External accounts" under
  Account scope), with the banner offering to add it.
- A `scope` that names no account is dropped the same way on the pages the server does not redirect: account pages,
  the workspace settings page and the wizards. A malformed one holds the page back until it is gone. A well-formed
  one the workspace does not hold is looked up with the external option's single-account query, which the account
  selector already makes, and dropped once the lookup places nothing; the page renders meanwhile, and a lookup that
  fails keeps the scope.

## Getting started

`/workspace` (`WorkspaceEntryPageClient`) reads the default workspace (`useDefaultWorkspaceId`, which creates it on a
first visit) and the onboarding state, and decides:

| Onboarding | Wallet | Outcome |
| --- | --- | --- |
| done | any | `router.replace('/overview')`, the default workspace being the one a URL without `ws` opens, so Back skips the redirect |
| pending | none | `router.replace('/')` |
| pending | connected | Getting started (`WorkspaceGettingStarted`) |

The onboarding state is a device-level marker, `aragon-ftue-getting-started` (`workspaceOnboardingUtils`): `pending`
from the moment the app creates the default workspace, on this route or behind `WorkspaceGate` on the way to a shared
link, `done` once Getting started adds accounts or is skipped. A missing marker reads as done, so users who held a
workspace before the app started creating one never see Getting started. Only this route reads it: an invited
visitor stays on the page they opened, and the landing page sends them here once they connect a wallet, so they get
Getting started then; without a wallet, entering here sends them to the landing page rather than to their still empty
workspace. A visitor who already added an account through `WorkspaceExternalAccountBanner` still gets Getting started,
which adds the picked accounts beside it. It replaces the "registry is empty" trigger, which the default workspace
makes unreachable.

The wallet reads as disconnected until it settles, so a pending onboarding waits for it before deciding, rendering
nothing meanwhile (no spinner: the wait is short). A done onboarding redirects as soon as the default workspace is
read, showing "Opening your workspace…" with a spinner while the workspace route loads. Getting started latches once
shown: it owns the page from then on, leaving on a disconnect and for the workspace it fills, so the entry route never
redirects again once the onboarding is marked done. Once disconnected it renders nothing while it leaves, so no wallet-less state shows before the
landing page. The landing page, in turn, stays visible behind the connect modal and goes blank only once a wallet is
connected or restoring. Each side prefetches the other on mount (`/workspace` from the landing page, `/` from Getting
started), so the swap takes about a frame, as in the design.

The content column is 800px wide at most, with 32px between the header, the body and the actions.

- **Scan status** — while the suggestions are read, "Scanning N networks, N found so far"
  (`workspaceGettingStarted.scanning`) sits under the header, outside the card.
- **Status alert** — `WorkspaceAccountSelectStatusAlert`, above the card, with a **Retry** button that reads the
  suggestions again (the scan status shows meanwhile). A failed read reports "Couldn’t load your accounts." (critical);
  otherwise a source that could not be read warns "Some of your accounts could not be loaded.". One alert at a time:
  a failed read keeps the last list, which may be incomplete too.
- **Selector** — `WorkspaceAccountSelect` in a `Card`. Its own empty state, e.g. after a search with no match, reads
  "No accounts found" with "Add by address".
- **Create a new account** — a button under the card that opens the [Create account](#create-account) dialog; the
  account it deploys is added to the selection (once). It is primary once the scan has finished with nothing to list
  (no suggestion, no account added by address or created, no selection), as the design does, secondary otherwise.
- **No accounts** — once a complete scan has settled with no suggestions and nothing is selected, a standalone
  `CardEmptyState` ("No Safes or Aragon DAOs found", wallet illustration) replaces the card, the create button and
  the actions. Its primary button is "Create a new account"; its secondary, "Add account by address", brings the
  card and the actions back with the selector opened on its address view (`initialMode="address"`). Going back with
  no account added brings the empty card back; an account added by address or created keeps the selector, as it
  stays listed even unchecked.
- **Actions** — "Add accounts later" and "Add N accounts" call `addWorkspaceAccounts` on the default workspace (none
  for later, which writes nothing), then invalidate the workspace and the lists, mark the onboarding done
  (`workspaceOnboardingUtils.markOnboardingDone`) and the welcome pending (`workspaceWelcomeUtils.markPendingWelcome`)
  and `router.replace('/overview')`, the default workspace's overview, where the workspace layout opens
  `WorkspaceWelcomeDialog` (`WorkspaceDialogId.WELCOME`, "Your workspace is ready") once, marking it seen. A ref holds
  the write to one call; the buttons stay busy after success until the navigation leaves the page. A failed write
  keeps the onboarding pending.
- **Mobile footer** — below `md`, the actions sit in a bar stuck to the bottom of the screen, spanning the page
  (its negative margins cancel the padding of `Page.Main`); from `md` up they sit in the page flow.
- **No wallet** — every disconnect, from the close button, the wallet or a dropped session, returns to the landing
  page (`router.replace('/')` once disconnected). The close button disconnects first, as the landing page sends a
  connected wallet back here; when the disconnect fails it leaves all the same. A switch to another account of the
  wallet clears the selection and the accounts added by address (the selector is keyed by the wallet address).

## Workspace admin

`/workspace/{workspaceId}/settings` (`WorkspaceAdminPage`, in `(workspace)`, the Workspace admin link of the
navigation) is where a workspace is seen and changed without the wizard. It is the one page naming its workspace on
the path, so an unknown ID there shows "Workspace not found" (see above); its links carry that ID as `ws` and the
`scope` as it is.

- **Details** (in `WorkspaceAdminPageClient`) — name with avatar, description, links. "Edit details" opens
  `WorkspaceEditDetailsDialog` (`WorkspaceDialogId.EDIT_DETAILS`, params `{ workspaceId }`), which reuses
  `CreateWorkspaceForm.Metadata` and saves through `updateWorkspaceDetails`. A new avatar is pinned by
  `useResolveWorkspaceAvatar`, shared with the publish dialog. Opened by ID so other entry points can reuse it.
- **Accounts** (`WorkspaceAdminAccounts`) — one `WorkspaceAccountItem` per account with `onRemove`, which turns the
  overview's link row into a row with a "Remove from workspace" menu (removes at once, no confirmation). Names and
  avatars come from `useWorkspaceDaos`. "Add account" opens the Add accounts dialog.
- **Storage** (aside of `WorkspaceAdminPageClient`) — Published "None" and Sync "Local only". "Export workspace"
  downloads `{workspaceId}.json` from `exportWorkspace`.
- **Import** — the workspace selector's "Import workspace" item opens the file picker at once; a valid export becomes
  a new workspace and opens on its overview (`/overview?ws={id}`), the lists invalidated so the selector holds it.

## Add accounts

`WorkspaceAddAccountsDialog` (`WorkspaceDialogId.ADD_ACCOUNTS`, params `{ workspaceId }`) adds existing accounts to a
workspace without the wizard. It opens from the account selector, the workspace settings page and the overview's
empty state,
through `useWorkspaceAddAccountsDialog`: the dialog requires a wallet, so the hook asks to connect one first.

- **Selector** (`WorkspaceAccountSelect`) — a multi-select on `DataListSelect`, the shell of the withdraw asset
  selector (`AssetAddressSelect`), so both share search, the "Add address" action and the address view. Rows are
  `WorkspaceSelectAccountDialogItem` in multi-select mode. Accounts the workspace holds are always listed last, ranked
  among themselves like the others, labelled "In workspace", checked and not selectable (not dimmed or highlighted).
  Accounts are matched on network and address, case-insensitively (`workspaceUtils.isSameNetworkAddress`). A selected
  account a refetch drops from the suggestions stays listed first, with the details last seen, so it can be unticked.
  A failed read is left to the status alert: the list keeps what it holds, or shows its empty state ("No accounts
  found", "Add by address"). A wallet change clears the selection; accounts added by address stay, as they belong to
  no wallet.
- **Suggestions** (`useWorkspaceAccountSuggestions`) — the accounts the connected wallet deployed, then the ones it
  is a member of, labelled "Member". One paginated query (`workspaceQueryService.getAccountSuggestions`) that the hook
  reads to the last page, so search and the address view only run against the complete list. A new backend endpoint
  will serve it; until then a stand-in (`workspaceAccountSuggestionsStandIn.ts`) builds it from every page of
  `daos/member/:address` (deployed when `dao.creator` is the wallet) and the Safes the wallet signs for on each Safe
  network, all labelled member, returned as one page.
- **Lookup** (`useWorkspaceAccountLookup`) — an address, or an ENS name normalized and resolved on Ethereum, is
  checked on every supported network in one `query/accounts` request once the list is complete; each network it is a
  DAO or a Safe on is a selectable row, "In your list" when the list already has it. "Not a Safe or Aragon DAO" only
  when every network answered `unsupported`; anything else that finds nothing shows the lookup error — a network
  that answered `unavailable` (it may hold the account), an empty or unknown-type answer, a failed request, a 404
  included (a backend without the batch fix 404s real accounts too, see Known gaps). An answer found earlier wins over
  a failed refetch, the ENS resolution's included. An answer with an `unavailable` network is stale at once for the
  lookup only, so the next read asks again; other readers of `useWorkspaceAccounts` keep theirs for five minutes.
- Adding writes the accounts one at a time with `addWorkspaceAccount`, which reads the stored workspace each time.
- **Empty list** — the selector's empty state reads "No accounts found" / "Search for another account or add it by
  address", with a single "Add by address" button opening the address view.
- **Status alert** — the same alert as on Getting started, with Retry, sits above the selector. The dialog shows
  no scan status line: the list's placeholder rows stand for it.
- **Create a new account** (footer) opens the [Create account](#create-account) dialog stacked on this one. The
  deployed account is added to the selection (earlier ticks stay) and this dialog stays open.
- A selected account no suggestion holds (e.g. one just deployed) is named through the accounts lookup
  (`useWorkspaceAccounts`), DAO or Safe; a DAO shows its avatar through `useWorkspaceDaos`, a Safe the Safe logo.

## Create account

`WorkspaceCreateAccountDialog` (`WorkspaceDialogId.CREATE_ACCOUNT`, requires a wallet, `size: 'lg'`) deploys an account
from a `WizardDialog.Container`, through `useWorkspaceCreateAccountDialog` (asks to connect a wallet first;
`{ stack: true }` opens it on top of another dialog). Params: `{ onCreated(account: IWorkspaceAccount) }`.

The form is the dialog's own, built from shared primitives rather than the `/create/dao` form parts. Its shape
(`IWorkspaceCreateAccountForm`): `network`, `name`, `description`, `avatar`, `resources`, `members` (the signers, named
as `ManageMembershipAddressList` expects), `threshold` and `accountType`. Steps:

1. **Network**: radio list of networks (`WorkspaceCreateAccountDialogNetwork`), Ethereum Sepolia by default.
2. **Details**: name (required), description, `AvatarInput`, `ResourcesInput`. No ENS subdomain, as these are
   accounts rather than DAOs and a subdomain can be set later: the deploy request submits `ens: ''`, so no name is
   registered.
3. **Signers and approvals** (`WorkspaceCreateAccountDialogSigners`): `ManageMembershipAddressList` (the connected
   wallet is the first signer) and `NumberProgressInput` with `hideInputLabel` for the approvals, clamped to the
   number of signers; one by default.
4. **Account type**: cards, Safe selected where supported. Elsewhere Aragon is selected and Safe is disabled with a reason.

`buildCreateAccountRequest(form, { onCreated, t })` and `buildCreatedAccount(accountType, deployed)` are the one place
that differs per account type. The request is `{ dialogId, params }`: ARAGON opens `PublishDaoDialog` with the
multisig `plugin` and labels; SAFE opens `SafeDeployTransactionDialog` with the form's owners and threshold. A DAO
keeps its name, description, logo and links in IPFS metadata, so its account has no `metadata`. A Safe has none
on-chain, so its account stores the name, description, pinned logo and links in `metadata`. The Safe
receipt is decoded on confirmation; Done hands the address to the wizard. Submit opens the deploy dialog stacked; closing it or a
rejected wallet request returns to the filled-in wizard. The wizard closes only from `onCreated`: after indexing
for Aragon, or after confirmation and Done for Safe.

Multisig settings: `onlyListed: true`, members = the signers, `minApprovals` = the threshold, target the DAO itself.

What `onCreated` does per entry point:

| Entry point | After deployment |
| --- | --- |
| Getting started (both buttons) | Ticks the new account in the selection, keeping existing ticks |
| Add accounts footer | Same; the Add accounts dialog stays open |

A created row is named through the accounts lookup (see Add accounts above). The All Accounts dropdown offers only
"Add account": creating goes through the Add accounts dialog.

Shared pieces it relies on:

- `TransactionDialog` (managed mode) takes `dialogId`, so the footer Cancel, Success and "Proceed anyway" close only
  that dialog of the stack (omitted closes all, as before), and `onProceedAnyway(receipt)`, called instead of linking out
  on "Proceed anyway".
- `WizardDialog.Container` takes `dialogId`, so its step-1 footer "Close" closes only its own dialog when stacked.
- `CreateDaoSlotId.CREATE_DAO_BUILD_PLUGIN_SETTINGS` builds a plugin's install settings from
  `{ network, signers, minApprovals }` (`buildCreateDaoPluginSettings` for multisig); the module imports no multisig code,
  only the plugin id.
- `PublishDaoDialog` takes optional `plugin` (`{ pluginId, settings }`, resolved through that slot instead of the Admin
  settings), `onCreated({ address, network })` (replaces the "View DAO" link) and `labels` (`title`, `description`,
  `submit`, `success`).

In `onCreated` mode it sets `preventCloseWhileBusy` (with `dialogId`): Cancel is disabled while the wallet prompt is
open, and Escape is ignored then, while Cancel is disabled and from confirmation until the success action ("Proceed
anyway" included), so a signed deployment always reaches `onCreated`. Other transaction dialogs and `/create/dao` are
unchanged. Known gap: a wallet disconnect while the DAO is still indexing unmounts the dialogs (`requiresWallet`)
without calling `onCreated` (the account can be added by address).

## Feature flag

The whole feature sits behind the `workspaces` flag (`src/shared/featureFlags/featureFlags.constants.ts`, key
added to `FeatureFlagKey` in `featureFlags.api.ts`). Enabled in `local` and in `occ`, the soft-launch environment
(new.app.aragon.org); `false` by default, so preview, development, staging and production are off. The registry
lives in `localStorage`, so a workspace exists only in the browser that created it.

Every route gate is the same server-side check — `await featureFlags.isEnabled('workspaces')`, else `notFound()`:

| Entry point | Gate |
| --- | --- |
| `/create/workspace` | `LayoutWizardCreateWorkspace` and `createWorkspacePage` |
| `/workspace` | `workspaceEntryPage` |
| `(workspace)`: the sections, the account pages, `/workspace/{workspaceId}/settings` | `LayoutWorkspace` and every workspace page, the account section redirects included |
| `/account/{network}/{address}/…` | `LayoutWorkspaceAccount`, on top of the above |
| `/account/{network}/{address}/create/…` (`(wizard)`) | the wizard layouts and the wizard pages |
| Explore CTA | `exploreDaosPageClient` (client) — `useFeatureFlags().isEnabled('workspaces')` |

Notes:

- The layouts are gated, not only the pages: a layout still renders around its page's 404, so with only the pages
  gated a disabled feature would show the workspace navigation, the gate's error state and the wizard, and the
  layouts would still prefetch from the backend. A 404 raised in `LayoutWorkspace` sits above
  `(workspace)/not-found.tsx`, so it falls through to the root not-found page, without the workspace
  navigation.
- Nested layouts and pages render in parallel, so the 404 of a parent layout does not stop a child from running.
  That is why `LayoutWorkspaceAccount` and the pages keep their own check. The flag snapshot is cached per request
  (`React.cache`), so the repeated checks cost one read.
- `next.config.mjs` holds no workspace redirect: the account section redirects are server pages, gated like the
  others. The check also keeps every workspace route dynamic (see Routes and layouts).
- `notFound()` must not be imported from `next/navigation`: that is aliased to the client-hooks wrapper
  (`src/shared/lib/nextNavigation`), which cannot re-export server functions. See the comment in
  `src/shared/utils/notFoundUtils/notFoundUtils.ts`.
- `workspaceDialogsDefinitions` stays registered in `providersDialogs` unconditionally. The publish dialog can
  only be opened from the create wizard, which is itself gated, so registration alone exposes nothing.

## Account resolution

Account addresses are resolved through the workspace query API
([app-backend#1556](https://github.com/aragon/app-backend/pull/1556)):

```
POST /v2/workspaces/query/accounts     body: { accounts: [{ network, address }] }
     -> { data: [{ network, address, type, status, indexed, name?, safe?, error? }] }
```

`src/modules/workspace/api/workspaceQueryService/` wraps **the whole `query/*` surface**, one client service per
API surface rather than one per resource — `accounts` and `assets` today, the remaining three when they are wired.
Notes that shape the client:

- **v2 only** — the version is forced with `apiVersionUtils.buildVersionedUrl(path, { forceVersion: 'v2' })`, the
  same way `daoService` forces v2 for permissions.
- **POST that only reads.** The account list does not fit in a URL. Query-string params are rejected with 400.
- **Never match the response by index.** The backend removes duplicates and checksums addresses, so the response can
  be shorter and reordered than the request — `workspaceUtils.findAccountInfo` matches on network + address.
- Max 100 accounts per request; a bigger list is a 400. Not enforced in the UI yet (see Known gaps).
- The response `safe` field (full Safe configuration) is intentionally not modelled: nothing in the create flow
  needs it.

### Validation and type detection

`status` drives both:

| `status` | Meaning | Row validation | Stored `type` |
| --- | --- | --- | --- |
| `available` | Indexed DAO or readable Safe | passes | `DAO` / `SAFE` from `type` |
| `unsupported` | Neither a DAO nor a Safe on a covered network | `error.unsupportedAccount` | — |
| `unavailable` | Source exists but could not be read now (rate limit, timeout, gateway down) | `error.unverifiedAccount` | — |

`unavailable` is transient, so its message asks the user to retry rather than calling the address invalid. It still
blocks: storing an account whose type is unknown would corrupt the registry, and `WorkspaceAccountType` deliberately
has no `UNKNOWN` member. Locally this means Safe accounts need `aragon-gateway` running — without it every non-DAO
address comes back `unavailable`.

Each account row also shows what resolved, under its network and address fields
(`createWorkspaceFormAccountIdentity`): a `DaoAvatar` plus the DAO's name and a `DAO` tag, or a wallet
`AvatarIcon` plus the truncated address and a `Safe` tag, with a spinner while the lookup is in flight. Nothing is
rendered for an `unsupported`/`unavailable` address — the field error already states the reason. The endpoint names
DAOs only (`name: dao.name ?? null`) and returns no logo, so a Safe shows its address and the avatar falls back to
its initial; naming a Safe is what the optional account metadata is for.

The row lookup follows the `manageMembershipAddressList` precedent: a React Query hook (`useWorkspaceAccounts`)
gated with `enabled` on a well-formed address, a synchronous validator reading its data, and an effect that
re-`trigger`s the field once the lookup resolves. `staleTime` is 5 minutes because resolving a non-DAO address costs
a gateway round trip and on-chain reads (`getCode`, then the Safe's state) — not a Safe Transaction Service call,
so it spends none of the hourly Safe API budget — and the backend caches only a resolved Safe, never a miss.

At submit, `publishWorkspaceDialog` re-resolves **all** accounts in one batched `fetchQuery` and
`buildWorkspace` reads each account's type from it. An account that no longer resolves throws an `invariant` rather
than storing a guessed type, which surfaces as the dialog's error state with a retry.

## Wiring

- `src/modules/application/components/providers/providersDialogs.ts` — spread `workspaceDialogsDefinitions`.
- `src/modules/explore/pages/exploreDaosPageClient.tsx` — a fourth `CtaCard` in the CTA row. It must use
  `onClick: () => router.push('/create/workspace')`, **not** `href`: `CtaCard` forces `target="_blank"` plus an
  external-link icon whenever `href` is set.
- `src/shared/types/workspace*PageParams.ts` — the route params: `IWorkspacePageParams { workspaceId }` (the
  workspace settings page), `IWorkspaceAccountPageParams { network, address }` and its extensions for a member
  (`memberAddress`), a proposal (`proposalSlug`) and the create-proposal wizard (`pluginAddress`), exported from
  `src/shared/types/index.ts`.
- `src/assets/locales/en.json` — `app.workspace.*` (new top-level module namespace),
  `app.shared.networkInput.*`, and one new explore CTA block.

## File inventory

New:

```
src/shared/components/forms/networkInput/{networkInput.tsx,networkInput.api.ts,networkInput.test.tsx,index.ts}
src/shared/types/workspacePageParams.ts

src/modules/workspace/
├── api/workspaceQueryService/          # the whole POST /v2/workspaces/query/* surface
│   ├── domain/{workspaceAccountInfo.ts,workspaceAsset.ts,workspaceAssetListResponse.ts,workspaceCoverage.ts,index.ts}
│   ├── domain/enum/{workspaceAccountInfoStatus.ts,workspaceAccountInfoType.ts,workspaceCoverageStatus.ts,workspaceCoverageSource.ts,index.ts}
│   ├── queries/useWorkspaceAccounts/{useWorkspaceAccounts.ts,index.ts}
│   ├── queries/useWorkspaceAssetList/{useWorkspaceAssetList.ts,index.ts}
│   ├── queries/useTrackWorkspaceAccounts/{useTrackWorkspaceAccounts.ts,index.ts}
│   ├── queries/index.ts
│   └── {workspaceQueryService.ts,workspaceQueryService.api.ts,workspaceQueryServiceKeys.ts,workspaceQueryService.test.ts,index.ts}
├── api/workspaceService/
│   ├── domain/{workspace.ts,workspaceAccount.ts,workspaceTarget.ts,index.ts}
│   ├── domain/enum/{workspaceAccountType.ts,index.ts}
│   ├── queries/useWorkspace/{useWorkspace.ts,index.ts}
│   ├── queries/index.ts
│   ├── mutations/useAddWorkspaceAccount/{useAddWorkspaceAccount.ts,index.ts}
│   ├── queries/useDefaultWorkspaceId/{useDefaultWorkspaceId.ts,index.ts}
│   ├── mutations/useAddWorkspaceAccounts/{useAddWorkspaceAccounts.ts,index.ts}
│   ├── mutations/useCreateWorkspace/{useCreateWorkspace.ts,index.ts}
│   ├── mutations/index.ts
│   ├── {workspaceService.ts,workspaceService.api.ts,workspaceServiceKeys.ts,workspaceService.test.ts,index.ts}
├── components/createWorkspaceForm/
│   ├── createWorkspaceFormDefinitions.ts
│   ├── createWorkspaceFormAccountIdentity/{createWorkspaceFormAccountIdentity.tsx,index.ts}
│   ├── createWorkspaceFormMetadata/{createWorkspaceFormMetadata.tsx,index.ts}
│   ├── createWorkspaceFormTargets/{createWorkspaceFormTargets.tsx,createWorkspaceFormTargetsItem.tsx,index.ts}
│   ├── createWorkspaceFormAccounts/{createWorkspaceFormAccounts.tsx,createWorkspaceFormAccountsItem.tsx,index.ts}
│   └── index.ts
├── components/workspaceAccountItem/{workspaceAccountItem.tsx,index.ts}
├── components/workspaceGate/{workspaceGate.tsx,workspaceGateNotFound.tsx,index.ts}
├── components/workspaceDaoBoundary/{workspaceDaoBoundary.tsx,index.ts}
├── components/workspaceExternalAccountBanner/{workspaceExternalAccountBanner.tsx,index.ts}
├── components/workspaceAccountStateCard/{workspaceAccountStateCard.tsx,index.ts}
├── components/workspaceSectionGuard/{workspaceSectionGuard.tsx,index.ts}
├── components/layoutWizardCreateWorkspace/{layoutWizardCreateWorkspace.tsx,index.ts}
├── components/workspaceWizard/{workspaceWizard.tsx,workspaceWizardDefinitions.ts,index.ts}
├── constants/{workspaceDialogId.ts,workspaceDialogsDefinitions.ts}
├── dialogs/publishWorkspaceDialog/{publishWorkspaceDialog.tsx,publishWorkspaceDialogUtils.ts,index.ts}
├── dialogs/workspaceWelcomeDialog/{workspaceWelcomeDialog.tsx,index.ts}
├── dialogs/workspaceCreateAccountDialog/{workspaceCreateAccountDialog.tsx,workspaceCreateAccountDialogDefinitions.ts,workspaceCreateAccountDialogNetwork.tsx,workspaceCreateAccountDialogSigners.tsx,index.ts}
├── hooks/useWorkspaceCreateAccountDialog/{useWorkspaceCreateAccountDialog.ts,index.ts}
├── pages/createWorkspacePage/{createWorkspacePage.tsx,createWorkspacePageClient.tsx,index.ts}
├── pages/workspaceEntryPage/{workspaceEntryPage.tsx,workspaceEntryPageClient.tsx,workspaceGettingStarted.tsx,index.ts}
├── components/workspaceAccountSelector/{workspaceAccountSelector.tsx,index.ts}
├── hooks/useWorkspaceAccountOptions/{useWorkspaceAccountOptions.ts,index.ts}
├── hooks/useWorkspaceAccountInfos/{useWorkspaceAccountInfos.ts,index.ts}
├── hooks/useWorkspaceUrlParams/{useWorkspaceUrlParams.ts,index.ts}
├── hooks/useCurrentWorkspaceId/{useCurrentWorkspaceId.ts,index.ts}
├── hooks/useTrackWorkspaceSafes/{useTrackWorkspaceSafes.ts,index.ts}
├── hooks/useWorkspaceSyncingSafes/{useWorkspaceSyncingSafes.ts,index.ts}
├── components/workspaceSelector/{workspaceSelector.tsx,index.ts}
├── components/workspaceAssetList/{workspaceAssetList.tsx,index.ts}
├── components/workspaceAssetsAsideCard/{workspaceAssetsAsideCard.tsx,workspaceAllAssetsAsideCard.tsx,workspaceDaoAssetsAsideCard.tsx,index.ts}
├── components/workspaceProposalList/{workspaceProposalList.tsx,index.ts}
├── components/workspaceProposalsAsideCard/{workspaceProposalsAsideCard.tsx,workspaceAllProposalsAsideCard.tsx,workspaceDaoProposalsAsideCard.tsx,index.ts}
├── hooks/useWorkspaceAssetListData/{useWorkspaceAssetListData.ts,index.ts}
├── hooks/useWorkspaceDaos/{useWorkspaceDaos.ts,index.ts}
├── hooks/useWorkspaceProposalListData/{useWorkspaceProposalListData.ts,index.ts}
├── pages/workspaceAssetsPage/{workspaceAssetsPage.tsx,workspaceAssetsPageClient.tsx,index.ts}
├── pages/workspaceDetailsPage/{workspaceDetailsPage.tsx,workspaceDetailsPageClient.tsx,index.ts}
├── pages/workspaceProposalsPage/{workspaceProposalsPage.tsx,workspaceProposalsPageClient.tsx,index.ts}
├── utils/workspaceFormUtils/{workspaceFormUtils.ts,index.ts}
├── utils/workspaceUtils/{workspaceUtils.ts,workspaceUtils.test.ts,index.ts}
├── utils/workspaceAccountInfoUtils/{workspaceAccountInfoUtils.ts,index.ts}
├── utils/workspaceUrlUtils/{workspaceUrlUtils.ts,index.ts}
├── pages/workspaceAccountSectionRedirectPage/{workspaceAccountSectionRedirectPage.tsx,index.ts}
└── index.ts

src/modules/application/components/layouts/layoutWorkspace/{layoutWorkspace.tsx,index.ts}
src/modules/application/components/navigations/navigationWorkspace/{navigationWorkspace.tsx,navigationWorkspaceUtils.ts,index.ts}
src/app/create/dao/layout.tsx
src/app/create/workspace/{page.tsx,layout.tsx}
src/app/workspace/page.tsx
src/app/(workspace)/…   and   src/app/(wizard)/…   (see Routes and layouts)
src/modules/application/hooks/useWizardReturnTo/{useWizardReturnTo.ts,index.ts}
```

Modified: `providersDialogs.ts`, `exploreDaosPageClient.tsx`, `src/shared/types/index.ts`, `en.json`,
`finance/hooks/useAssetListData` (uses the extracted normaliser), `finance/components/assetList/index.ts` (exposes
`AssetList.Item`),
`src/shared/featureFlags/{featureFlags.constants.ts,featureFlags.api.ts}`, `src/shared/testUtils/formWrapper.tsx`
(gained an optional `defaultValues` prop).
Deleted: `src/app/create/layout.tsx`.

## Relationship to branch 1096

`app-1096-outstanding-aragon-workspaces-questions` already contains `src/modules/workspace/` with
`IWorkspace`, `IWorkspaceAccount`, `WorkspaceAccountType`, a mocked `workspaceService`, `workspaceMocks`,
assets/transactions/members pages, `layoutWorkspace` and `navigationWorkspace`. This work reimplements the
overlapping pieces on `main`.

Whichever branch lands second must reconcile:

| File | Conflict |
| --- | --- |
| `api/workspaceService/domain/workspace.ts` | this branch adds `targets` |
| `api/workspaceService/domain/workspaceAccount.ts` | identical — should merge clean |
| `api/workspaceService/domain/enum/workspaceAccountType.ts` | identical |
| `api/workspaceService/workspaceService.ts` | 1096 is read-only from mocks; this adds localStorage + create |
| `api/workspaceQueryService/` vs 1096's `api/workspaceFinanceService/` | 1096 splits the query API per resource; this keeps one service for the whole `query/*` surface |
| `constants/workspaceMocks.ts` | removed on this branch: the registry has no mock workspaces; the only seed is the default workspace of `ensureDefaultWorkspace` |
| `index.ts` | both export from the module root — additive |
| `src/app/workspace/[workspaceId]/layout.tsx` | gone here: routing v2 moved the workspace to the query, and the layout to `src/app/(workspace)/layout.tsx` |
| `application/components/layouts/layoutWorkspace/` | 1096 fetches and hydrates, this one cannot (local-storage registry) |
| `application/components/navigations/navigationWorkspace/` | 1096 takes the resolved workspace, this one resolves it client-side; `buildLinks` lists different pages |
| `src/app/workspace/[workspaceId]/` | 1096 adds assets, members and transactions pages there; here they are sections under `src/app/(workspace)/` |

Paths, type names and file layout were chosen to match 1096 exactly so the merge is additive wherever possible.
Keep it that way when extending this.

## Known gaps

- **Account suggestions come from a stand-in** until a backend endpoint serves them (see
  [Suggestions backend endpoint](#suggestions-backend-endpoint)). Until then:
  - DAOs the wallet deployed without being a member are not suggested: `daos/member` only lists memberships.
  - Every Safe is labelled "Member": the Safe API calls every signer an owner.
  - A Safe network that fails, e.g. on the shared quota, drops its Safes. The list is flagged incomplete: an alert
    reads "Some of your accounts could not be loaded." with a Retry button. The list also goes stale after 30 seconds
    instead of 10 minutes, so it is read again on the next mount or window focus.
  - The alert names no network, though the design names the one that failed. The stand-in could, but an endpoint
    that returns the Safes can only if it reports the networks it could not read.
  - To stay under the Safe API rate limit, Safe networks are read three at a time.
  - The "N found so far" count jumps from 0 to the total, as the stand-in returns one page.
- **Search in `DataListSelect` shows the first page of matches only:** pagination is hidden while searching, as it
  was in the withdraw asset selector, so matches past it need a narrower search.
- **Admin page Storage values are fixed** ("None", "Local only") until workspaces can be published.
- **Import is a stopgap.** It opens the file picker straight from the selector and reports an invalid file with a
  browser alert, as the app has no toast.
- The 100-account request limit is not enforced in the UI; a longer list fails at submit with a 400.
- **The to-do list is a v1 built on memberships, not voting power.** A token holder is listed for a proposal even
  when their balance at its snapshot was zero, since the backend judges eligibility on its current membership rows.
  Both lists are cut at 50 rows by the backend, so a wallet with more open work than that sees the newest rows
  only. The Safe bodies of a process only surface when the Safe is itself a workspace account, and a Safe
  account only contributes transactions when the backend tracks it (a body or process of some DAO, or an
  admin-registered Safe), which is also what the transactions feed requires.
- **The backend aggregates no Safe assets or transactions (verified on sandbox, `sandbox.backend.aragonservices.in`,
  2026-10-28).** `query/assets` and `query/transactions` return few or no rows for real Sepolia Safes that hold
  balances and transfers (2 asset rows and 5 transaction records on the Safes checked), with coverage `source:
  "index"`, `status: "unverified"`, `partial: true`; `WorkspaceCoverageSource.SAFE` never appears for them.
  `query/members` is the exception: it returns the owners of a Safe account with `source: "safe"`. The accounts endpoint reports such a Safe as `indexed: false`, and the backend does not fall back to the
  Safe transaction service for these two resources. The control isolates the cause: six indexed DAOs sent with the
  identical request body returned five rows each, `source: "index"`, `available`, `partial: false`, so the request
  shape is not at fault. `query/accounts` *does* reach Safe infrastructure (`type: "safe"`, `status: "available"`,
  and the full `safe` block: owners, `threshold`, `version`, `nonce`, `modules`, `guard`, `meta.source: "chain"`),
  so Safe **resolution** works and Safe assets and transactions **aggregation** does not exist. The premise that the workspace endpoints
  aggregate Safe data, which this work was built on, was read off doc comments and was false; this check is what
  caught it. It holds for sandbox only: staging and production may be configured differently, and it says nothing
  about a local `aragon-gateway`.

  **Accepted consequence:** until the backend aggregates Safe assets and transactions, a selected Safe shows a
  list that is empty or incomplete and totals to match, **silently** — no warning and no explanation. That is deliberate. Coverage cannot carry the
  message, since `unverified` is the permanent state of every Safe and must not warn (see Coverage), and both a
  distinct "Safe accounts aren't aggregated yet" message and reverting to the blunt warning were considered and
  declined. The cost of the choice is that a sparse Safe page is indistinguishable from a sparse Safe.
- **`query/members` returns no membership for a DAO's Safe body (verified on sandbox, 2026-10-28,** DAO
  `0x23A16064466201bfB2b096B68c5103B70Da78394` with Safe body `0x1F01e6fe406295c9fe42189A2ef999636a04132a`**).**
  The owners of a Safe are only ever reported on the Safe account, so with the Safe not a workspace account the
  DAO's Safe body tab is empty. When the Safe is also an account its owners do appear, but only as Safe-account
  memberships, which link to the block explorer even under the DAO's Safe body tab. Pending a backend fix.
- **The Safe members page has no external-account state card.** `WorkspaceMembersPageClient` hands `isPending` to
  the list, so it stays loading while the client lookup is pending, but it does not render
  `WorkspaceAccountStateCard`: for a Safe the workspace does not hold, the list stays empty if that client lookup
  fails. The server lookup that routed the page to the Safe branch makes the failure unlikely, but the client request
  is a separate one, as on the proposals page.
- **`query/accounts` used to fail the whole request when one address was unplaceable** — a 404
  `{"code":"safeNotFound"}` for the entire batch instead of a per-entry `status: "unsupported"`. **Fixed on sandbox
  (verified 2026-11-09) and dev (verified 2026-11-19):** an unknown address, alone or in a batch, now comes back as an
  `unsupported` entry with a 200, including in the lookup's request for one address on every network. Staging and
  production were not checked. `workspaceUtils.resolveAccountState` still reads a single-account 404 as `NOT_FOUND`
  for backends without the fix; should the endpoint 404 for another reason (no workspace endpoints at all), every
  account route would 404.
- **A miscased account address fails the route with the generic error (verified on sandbox, 2026-11-09).** The
  backend answers 400 `badParams` to a mixed-case address whose EIP-55 checksum is wrong, on `query/accounts` and
  `GET /v2/daos/{id}` alike; lowercase and checksummed addresses are accepted. `isValidAccountId` accepts any casing,
  so e.g. `…5103B70Da78396` (a changed last digit) reaches the lookup, which reads the 400 as unavailable and throws,
  and a real DAO opened with one letter miscased fails the same way. The ID reaches many requests verbatim (lookup,
  DAO read, DAO pages, client lookups), so the fix is to normalize it once — redirect the URL to its checksummed form
  in `proxyUtils` — rather than per request. The create form can send such an address too: its check,
  `addressUtils.isAddress`, defaults to `strict: false`.
- The workspace proposal details page is the DAO page as is, so the links inside it still leave the workspace: its
  breadcrumb and its error `actionLink` resolve to `/dao/…`, as do the voter, publisher and settings links of its
  nested plugin components. Held back on purpose until the rest of the migration lands and every call site is
  visible; the row links into the page are done.
- The workspace proposals endpoint has no `onlyActive`, so an account scope counts the proposals of uninstalled
  plugins where the DAO proposals page does not. The list and its aside card agree with each other; the DAO page's
  own total for the same DAO can read lower.
- The All tab merges before paging, so page 1 is the 20 largest holdings across accounts — a quiet account may only
  appear on a later page. That is the API's design.
- The two tabs read different endpoints, so a backend difference (spam or decimals rules) could still show
  different numbers for one DAO; the shared normaliser only removes the client-side source of drift.
- Workspaces cannot be deleted.

### Suggestions backend endpoint

A new backend endpoint will bring in the account suggestions. When it lands:

- **Replace** the body of `workspaceQueryService.getAccountSuggestions` with the request to the endpoint, and its
  query parameters if they differ.
- **Remove** `api/workspaceQueryService/workspaceAccountSuggestionsStandIn.ts` and its test, which takes the
  three-at-a-time Safe reads with it.
- **Remove**, if the endpoint returns the Safes: `safeTransactionService.getSafesByOwner`, its test and
  `IGetSafesByOwnerParams`, and the `v1/owners/{address}/safes` entry of the Safe proxy allowlist
  (`proxySafeUtils.isSupportedPath`) and its tests.
- **Revisit** the "Scanning N networks, N found so far" message of Getting started, as the endpoint has no
  per-network progress.
- **Revisit** `isIncomplete`, the incomplete warning of `WorkspaceAccountSelectStatusAlert` and
  `incompleteSuggestionsStaleTime`: they go if the endpoint never returns partial results.
