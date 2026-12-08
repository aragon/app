# Workspace routing v2

Decision record for taking the workspace and the account selection out of the URL path, so that account pages have
their own URLs, independent of any workspace.

- **Status:** proposed 2026-11-17, accepted 2026-12-02. Supersedes [workspaceRouting.md](./workspaceRouting.md).
- **Implementation:** [APP-1455](https://linear.app/aragon/issue/APP-1455) — APP-1527 (always a workspace), APP-1529
  (routing switch), APP-1533 (detail-page breadcrumbs).

## Context

A workspace is a set of accounts (DAOs, Safes) that a user groups and customizes. It does not own them: an account
exists without any workspace, and it needs a direct, shareable URL that works for anyone.

Today every page sits under `/workspace/{workspaceId}/{accountId | all}/{section}`. That shape has three problems:

1. **One segment, two jobs.** `{accountId}` is both the account selector's value and the account the page belongs
   to. An account page (a proposal, a member) therefore cannot be shown while "All accounts" is selected: opening it
   switches the selector, which surprises users.
2. **Account links need a workspace.** A shared link carries the sender's workspace ID. The registry is
   `localStorage`, so the reader almost never has that workspace and gets a "pick a workspace" prompt first.
3. **The path suggests ownership.** `/workspace/account/page` reads as parent → child, but the workspace is an
   aggregation layer next to the accounts, not above them.

## Terms

| Term | Meaning |
| --- | --- |
| Workspace (`ws`) | The workspace whose navigation, accounts and customizations frame the page. Default: the first workspace in the registry, which always exists (see open question 9) |
| Scope (`scope`) | The account selector's value: one account ID (`{network}-{address}`), or none for "All accounts". It may name an account outside `ws`: the selector shows it as an external option and the banner offers to add it |
| Page account | The account an entity page shows (proposal, member, settings). Always in the path (same as any other required page param)|

**Rule:** changing the scope never changes the page account, and opening an account page never changes the scope.

## URL shape (same for all options)

| Page | URL |
| --- | --- |
| Section, aggregated over the scope | `/proposals`, `/assets`, `/members`, `/transactions`, `/overview`, `/todos` |
| Account page | `/account/{network}/{address}/proposals/{proposalSlug}`, `…/members/{memberAddress}`, `…/settings`, `…/permissions` |
| Wizard | `/account/{network}/{address}/create/{pluginAddress}/proposal`, `…/create/execute`, `…/create/transaction` (see open question 10) |
| Account section (redirect only) | `/account/{network}/{address}/proposals` → `/proposals?scope={network}-{address}`, `/account/{network}/{address}` → `/overview?scope=…` |
| Workspace page | `/workspace/{workspaceId}/settings` (the workspace is the subject, so it stays in the path; replaces today's `/workspace/{workspaceId}/admin`) |
| Entry | `/workspace` (opens the default workspace, or Getting started; see open question 9) |

Internal links to these pages carry the current `ws` and `scope` query params (the workspace page only `scope`, as
its workspace is in the path).

- **Note:** legacy routes (`/`, `/dao/…`) must stay unchanged for now. There is no `/safe/…` route: a Safe's page is
  its overview inside the workspace. Account routes are prefixed with
  `/account/` (see open question 6); section routes are static names no legacy route uses, so they stay at the root.
- Adding people to a workspace is a separate flow with its own URL, outside this record.
- The current `/workspace/{workspaceId}/…` routes are removed without redirects. Workspaces have been on in OCC
  (new.app.aragon.org) since 2026-11-24, so soft-launch users' bookmarks of these URLs break (they get a 404). This is
  accepted.
- A page account that is not in the workspace renders normally; the banner offers to add it (as external accounts
  do today).

The options below differ only in **where `ws` and `scope` live**.

## Options

### A. Query params (chosen)

`/proposals?ws={workspaceId}&scope={accountId}`. Missing params mean the default workspace and "All accounts".

- The URL is the full state: shareable, bookmarkable, back/forward restores the selection, each tab is independent.
- The server sees `scope` (if the selector navigates through the router, not `history.replaceState`).
- Every internal link must carry both params. A link that forgets them (e.g. a shared DAO component building
  `/dao/…` URLs) silently resets the selection. This is the reason `?account=` was rejected in v1. Mitigation: build
  every link through one helper.

### B. `localStorage` only

`/proposals`. The last used workspace and scope are stored on the device.

- No link can lose the selection, and URLs stay clean.
- The selection cannot be shared or bookmarked, back/forward does not restore it, and tabs overwrite each other.
- The server never sees the scope, so nothing scope-dependent can be prefetched.

### C. Query params, stored fallback

As A, but missing params fall back to the last used selection (from `localStorage`), then to the defaults. The page
then writes the resolved params into the URL (`router.replace`).

- Everything A gives, and a forgotten param falls back to the last selection instead of resetting it.
- A URL without params can open differently for different users. It only happens before the params are written in.
- Two places to read the selection from, but `localStorage` is only read when the URL has no params, never synced.
- Variation of this approach would be to extend workspace data model to define default workspace and account/scope.

### Comparison

| | A | B | C |
| --- | --- | --- | --- |
| Shareable / bookmarkable selection | yes | no | yes |
| Back/forward restores selection | yes | no | yes |
| Independent tabs | yes | no | yes, with the per-tab fallback below |
| A link without params | resets to defaults | keeps the selection | keeps the last selection |
| Server sees the scope | yes | no | after params are written in |

### Multiple tabs

- **A.** Each tab keeps its selection in its URL. Changing it in one tab never affects another. A new tab opened
  without params starts at the defaults.
- **B.** All tabs share one value; the last write wins. Read on load: other tabs jump to that selection on their next
  navigation. Synced via the `storage` event: all tabs switch together, even mid-wizard. `sessionStorage` instead:
  tabs are independent, but a new tab starts at the defaults.
- **C.** Open tabs behave like A. A URL without params reads `localStorage`, i.e. the selection of whichever tab
  wrote last, so a link that forgets the params can move a tab to another tab's selection. Fix: fall back to the
  tab's own selection first (`sessionStorage`), then to the device's last selection (`localStorage`), then to the
  defaults.
- **Default workspace and scope in the workspace data** (C's variation): no per-tab state, behaves like A's defaults.

## Decision

**Option A (query params).** `ws` and `scope` live in the URL only; missing or invalid params mean the default
workspace and "All accounts". All internal links are built through one helper so they carry both params.

## Consequences

- Layouts do not receive query params, so each section page resolves `scope` on the server: it validates it,
  prefetches the account and picks the aggregated or the account view. The `/account/{network}/{address}` layout
  validates and prefetches the page account.
- The workspace registry is `localStorage`, so `ws` is resolved on the client only.
- Every internal link goes through one helper that carries `ws` and `scope` exactly as the current URL has them. It
  never adds the default `ws`.
- A scope change keeps the pathname. Anything that resets on a pathname change (the mobile navigation dialog, error
  boundaries, dialogs) also has to react to `scope`, and page state such as tabs and filters is keyed by it.
- Shared DAO pages and wizards render inside the workspace as they are, so they build links on the route they run
  on ([Links](#links), [APP-1451](https://linear.app/aragon/issue/APP-1451)).

## Links

The `/dao/…` routes are being phased out. Until then (and while the `workspaces` flag can be off), shared components
run on both route families, so they never build `/dao/…` URLs directly.

- **Route.** `useDaoRoute()` returns `{ kind: 'dao' }` or `{ kind: 'workspace', ws, scope }`. Pages read it from the
  URL, dialogs keep the route they were opened on, and server pages get it as a `route` prop
  (`workspaceUrlUtils.getWorkspaceRoute`).
- **Helpers.** `workspaceUrlUtils` and `proposalUrlUtils` turn a route into a URL and hold the only legacy branch.
  Account paths mirror the legacy ones, so a workspace page is a thin wrapper around the DAO page
  (`WorkspaceProposalDetailsPage`).
- **Lint.** `lint/plugin/noLegacyDaoUrl` flags direct `/dao/…` URLs. Pages not yet migrated suppress it with
  `legacy route, migrates with <page>`, so `grep noLegacyDaoUrl` lists the backlog.

Details (dialogs, server pages, tests): `skills/shared/rules/dao-route-links/SKILL.md`.

## Open questions

1. **Account type in account URLs.** Keep one route per type (`/dao/…`, `/safe/…`), or use one `/{network}/{address}/…`?
   - Keep: the route picks the layout without a lookup, and mirrors the legacy `/dao/…` shape.
     A `/safe/…` URL with a DAO address must be redirected or rejected. (The standalone `/safe/…` route no longer
     exists.)
   - Drop: one route tree. The type comes from `POST /v2/workspaces/query/accounts` (one request per server render,
     already paid today by `LayoutWorkspaceAccount`).
   - DECISION: Drop the account type, long term we want to abstract away account-type specifics. Each page would need to resolve account type and to validate it, and to decide if given page is supported for the given type.
   - An account page or wizard the account type does not support (permissions on a Safe) is a 404. A section the
     scope's type lacks (`/proposals?scope=<Safe>`) redirects to `/overview`, keeping `ws` and `scope`.
2. **ENS** in account URLs (carried over from v1).
   - DECISION: we won't consider it for now, not needed for the first version.
3. What if given param, `ws` or `scope` is not valid?
   - Invalid means either malformed or "not found"
   - For `scope`, "not found" means the account does not exist. An account outside `ws` is valid (external option).
   - DECISION: we should remove such a param so that it falls back to default case
   - An invalid `ws` is removed on the client (`router.replace`), as only the client can read the registry. Other
     params are kept.
   - An invalid `scope` is removed on every page, so the selector falls back to "All accounts" everywhere; only the
     mechanism differs. Section pages remove it on the server (`redirect()`), as they look the scope's account up
     anyway to pick their view. Other pages (account pages, wizards, workspace settings) do not need the scope's data,
     so the client removes it (`router.replace`): a malformed one before the page renders; one that names no account
     once the account lookup, shared with the account selector, says so, while the page renders meanwhile so a valid
     external scope never waits. A lookup that fails keeps the scope.
   - Exception: on `/workspace/{workspaceId}/settings` the workspace is the subject of the page, so an unknown ID shows
     "Workspace not found" instead of a fallback.
   - The "pick a workspace" prompt for shared links goes away: there is always a default workspace (Q9).
4. What happens if someone opens an account-specific page link with a different account filter in the query param?
   - User would see an account-specific page and the account selector would still show account specified by the `scope` param
   - This could happen only if someone manually constructs the URL, so we don't care too much about this corner case
   - DECISION: picking an account in the selector on an account page opens the parent section for that scope
     (proposal → `/proposals`, member → `/members`, settings and permissions → `/overview`). The selector never
     leaves the page account and the scope disagreeing.
5. Do we even need `scope` query param? (if you want to see specific accounts then you have the page route with accounts in it)
   - See **One segment, two jobs.** section from the Context section above (we wouldn't be able to see an account specific page with "All accounts" selected)
6. A `/{network}/{address}/…` route at the root catches everything. Static routes like `/proposals` still win, but any unknown path would hit that route, which then has to check the network and return a 404. The legacy-prefix note already says the routes need a prefix. Something like `/account/{network}/{address}/…` would solve both problems.
   - DECISION: `/account/{network}/{address}/…`.
7. `/members?scope=A` and `/account/{network}/{address}/members` show the same data.
   - Say when each one is used, e.g. the selector only sets scope and never navigates to account pages.
   - Removing `scope` (the selector navigates to account routes) was considered and rejected: the selector would be
     read from the path, which brings back **One segment, two jobs.** and closes the door to a multi-account scope.
   - DECISION: one canonical URL per view. Account section URLs only redirect:
     - `/account/{network}/{address}/{section}` → `/{section}?scope={network}-{address}`, and
       `/account/{network}/{address}` → `/overview?scope=…`. The section page renders the account-specific view when
       `scope` is set (e.g. plugin members).
     - Real account pages are only entity pages (proposal, member) and account-only pages (settings, permissions).
     - Internal links are built canonical by the link helper and never hit the redirect; it serves typed, shared and
       external links only.
     - An incoming `ws` is carried over; without one, none is added (the default workspace).
     - An invalid account in the path is a 404, not a fallback (unlike the `ws` and `scope` params in Q3): the page
       account is a required path param.
     - Temporary redirect (307, Next.js `redirect()`), so the canonical form can still change.
     - The redirects are server pages, not `next.config.mjs` redirects, because they have to validate the account to
       return that 404.
8. **Workspace ID format.** `ws` puts the workspace ID in every URL, so its format now matters.
   - Today there are two formats: a slug of the name for created workspaces (`buildWorkspaceId`, `-2`, `-3`… on
     collision), and `my-workspace-{8 random chars}` for the default one (`buildDefaultWorkspace`).
   - The ID never changes on rename, so the URL can show a stale name.
   - Slugs and incrementing numbers are only unique within one device's registry. Published, shared workspaces need
     globally unique IDs.
   - DECISION: opaque, globally unique IDs (UUID, `crypto.randomUUID()`) for every workspace, the default one
     included. The name is display-only and never part of the ID.
   - No migration: existing slug IDs keep working as opaque strings, since a `ws` value is valid whenever the
     registry holds it. The demo IDs (`aragon-demo`, `xmaquina-demo`) stay as they are and stay reserved.
9. **Default workspace.** A missing or invalid `ws` opens the default workspace, but the registry has no default
   marker, and a visitor may have no workspace at all.
   - DECISION: the default workspace is the first workspace in the registry (insertion order). A default chosen by
     the user can come later.
   - DECISION: there is always a workspace. When the registry is empty, the workspace pages (wizards included) create
     an empty "My workspace" before rendering. They never do this on a demo workspace, whose registry is separate.
   - Getting started used to open when the registry was empty, which can no longer happen. A device-level marker,
     `aragon-ftue-getting-started` (`pending` | `done`), replaces that trigger. Only the automatic create sets it to
     `pending`, and a missing marker reads as `done`, so existing users never see Getting started again.
   - `/workspace`: marker pending with a wallet → Getting started; pending without a wallet → the landing page;
     done → the default workspace's overview. Getting started adds the picked accounts to the default workspace
     instead of creating one.
   - Accepted: someone whose first action is creating a named workspace also keeps the empty "My workspace", and
     it stays the default until workspaces can be deleted or a default can be chosen.
10. **Wizards.** They sit under the page account (`/account/{network}/{address}/create/…`) and outside the workspace
    navigation, as today.
    - DECISION: the entry points pass `returnTo` with the current path and query, so exit and cancel go back to where
      the wizard was opened. Without `returnTo` (a typed or shared URL), exit goes to `/proposals` or `/transactions`
      scoped to the page account: a wizard layout cannot read `ws` or `scope`.
    - Only a same-origin path (`/…`) is honoured as `returnTo`; anything else (another origin, a protocol-relative
      `//…` path) falls back to the default exit, so the param cannot be used as an open redirect.
