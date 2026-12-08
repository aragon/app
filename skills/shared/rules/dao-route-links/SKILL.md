---
name: dao-route-links
description: Links of shared DAO pages are built on the route they run on (DAO or workspace) through the route-aware helpers, never straight to `/dao/…`; workspace pages wrap the DAO pages as they are.
globs: apps/app/src/modules/workspace/utils/workspaceUrlUtils/**, apps/app/src/modules/governance/utils/proposalUrlUtils/**, apps/app/src/shared/hooks/useDaoRoute/**, apps/app/src/shared/components/dialogProvider/**, apps/app/src/modules/workspace/pages/**, apps/app/src/modules/workspace/components/layoutWizardCreateWorkspace*/**, apps/app/src/app/(workspace)/account/**, apps/app/src/app/(wizard)/account/**
kind: rule
---

# dao-route-links

The legacy `/dao/…` routes are on their way out; every link ends up in the workspace structure. Until then a shared DAO component runs on both route families (the `workspaces` flag can be off, and the workspace routes then 404), so it builds links on the route it runs on. The decision: `apps/app/docs/projectDocs/workspaceRoutingV2.md`, "Links"; the details are below.

## Canon

- `src/shared/hooks/useDaoRoute/` — `DaoRoute`, `readDaoRoute`, `useDaoRoute`, `DaoRouteContext`.
- `src/modules/workspace/utils/workspaceUrlUtils/workspaceUrlUtils.ts` — `getDaoAccountUrl`, `getDaoSectionUrl`, `getMemberUrl`, `getDaoOverviewUrl`, `getWorkspaceRoute`; `proposalUrlUtils` for proposals.
- `src/modules/workspace/pages/workspaceProposalDetailsPage/` (detail page) and `src/modules/workspace/components/layoutWizardCreateWorkspaceProposal/` + `pages/workspaceCreateProposalPage/` (wizard) — the wrapper shapes.

## What isn't obvious

- **Where the route comes from.** A page: the URL. A dialog: the route captured when it was opened (`DialogProvider` + `DialogRoot`), not the live URL — it can outlive a navigation. A dialog opened later from a callback (an approval, another dialog's button) gets `open(id, { params, route })` with the route of the page that made the callback; an explicit route wins over the inherited one. A server page: the `route` prop its workspace wrapper builds with `getWorkspaceRoute(searchParams)`.
- **The helpers own the only legacy branch.** Call sites stay route-agnostic; don't branch on `route.kind` to build a `/dao/…` URL. `lint/plugin/noLegacyDaoUrl` flags any other legacy builder; a page still on the legacy routes keeps its link with `biome-ignore lint/plugin/noLegacyDaoUrl: legacy route, migrates with <page>`.
- **Account paths mirror the legacy paths.** A new workspace page is a thin wrapper rendering the DAO page as is, under `(workspace)/account/[network]/[address]/` or, for a wizard, `(wizard)/account/…/create/…` with its layout. Declare a new wizard as a subsection of `create` in `workspaceUtils` (a test checks route folders against the declaration); a DAO-only page under a dynamic segment gates the type itself (`WorkspaceProcessDetailsPage`).
- **Lists vs. another DAO.** `getDaoSectionUrl` keeps the current scope; `getDaoOverviewUrl` scopes to the DAO it is given (external when the workspace does not hold it).
- **Server-safe.** The helpers run in server components, where the app's `@aragon/gov-ui-kit` alias is a `'use client'` shim: no GovKit address utils in them (viem `isAddress(…, { strict: false })` / `getAddress`).
- **Tests.** Wrap the workspace branch in `<DaoRouteContext.Provider value={route}>`; a `next/navigation` mock must keep `usePathname`/`useSearchParams` (`...jest.requireActual('next/navigation')`). Use a valid address: account URLs checksum it.
