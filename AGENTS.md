# Aragon App monorepo

pnpm workspaces + Turborepo monorepo. Node >=24.22.3, pnpm. The main package is `apps/app` (`@aragon/app`) — a Next.js 16 + React 19 + TypeScript plugin-based DAO governance platform.

This file is the team-shared agent entry point. `CLAUDE.md` imports it via `@AGENTS.md` so Claude Code picks up the same content. Personal/IC-local agent context lives under `.agents/local/` and `.claude/` (both gitignored) and **supplements** — never replaces — what's here.

## Commits from interactive agent sessions

A commit an agent makes for someone is that person's commit: they are its author, and it carries no agent co-author line (`.claude/settings.json` turns Claude Code's off). Commit and push only when they asked for it.

- **Local checkout:** commit with the checkout's own identity and signing, and override neither.
- **Cloud session:** git is set up as the platform's account (`Claude <noreply@anthropic.com>`), which also signs the commit, and the person's own key is not there. Leave the committer and the signature as they are and name the person as the author: `git commit --author="Name <id+login@users.noreply.github.com>"`, their GitHub noreply address. Ask for it if the session does not know it.

Check before pushing (`git log -1 --format='%an <%ae>'`): a commit whose author is the agent is not pushed. Say so and leave the change uncommitted instead. Keep the original author when applying someone else's commits.

## Monorepo layout

- `apps/*` — deployable applications, one Vercel project each. Every app owns its source, configs, docs and CHANGELOG; workspace specifics live in the workspace's README, not here.
- `packages/*` — workspace libraries. Most are version-only and ship inside their consumers; `@aragon/gov-ui-kit` and `@aragon/aragon-domain` are the exceptions — they are also published to npm for external consumers and own release flows of their own (see Releases). Libraries that ship `dist/` override Turbo `build` in their own `turbo.json` (`outputs: ["dist/**"]`, `cache: true`) so `^build` compiles them before dependents run.
- The product knowledge base (`aragon/platform-doc`, branch `development`) is not vendored here: `packages/docs-corpus` fetches and filters it at build time for its consumers — the assistant's documentation index (`apps/assistant/README.md`, "Documentation answering") and the public docs site `apps/docs`, served at app.aragon.org/help.
- `design/` — live prototypes of the app's flows for design work on a claude.ai canvas, driven by the `/aragon-app-canvas` skill (`design/README.md`). Not a workspace: nothing in it is built or released. `app-design-catch-up.yml` catches the prototypes up with `main` when an app release PR opens, in a pull request into `main`; an app change with no design needs no prototype edit in its own PR, unless it deletes or moves code that `design/sources.json` maps a prototype to: `pnpm test` then fails on `node design/publish/affected.cjs --check` (what to do: `design/RUNBOOK.md`, "Implement a design", step 4).
- Root — workspace infra only: `pnpm-workspace.yaml`, `turbo.json`, `biome.json`, `.github/`, `.husky/`, `.changeset/`, agent infra (`.agents/`, `.claude/`). The root `package.json` has no version.
- CI: workflows in `.github/workflows/` are named per workspace (`app-*.yml`, `assistant-*.yml`, `gov-ui-kit-*.yml`, `aragon-domain-*.yml`). Root scripts proxy through `turbo run <task>`, so `pnpm type-check` etc. work from the repo root.

### Releases

Every deployable workspace releases independently through the same PR-based flow, built from the reusable workflows of `aragon/github-templates` (referenced through its moving major tag `@v1`: a template fix reaches every repo at once, a breaking change ships as `@v2` and is adopted here in a PR of its own, opened by Dependabot); the packages each flow versions together are declared once in `.github/release-scopes.yml` (a flow names its scope via the `scope` input of `release-start`; the inversion into changesets `--ignore` flags happens inside the shared `compute-version` step). The shape, one `<workspace>-release.yml` per lineage: a scheduled or manual start runs `changeset version` for the scoped packages and opens a `Release <package>@x.y.z` PR (branch `release/<workspace>/…`) with its Slack thread → every push refreshes the summary and runs the checks (the app also lands on staging) → merging the PR is the release act → finalize tags the release (`@aragon/app@1.17.0`) and the tag triggers the production deploy or the npm publish, each announced in the same thread and closed with `release-complete`. The tag always goes on the PR head, the commit the checks ran on, never on the merge commit (which also carries whatever landed on `main` while the PR was open); release PRs are therefore merged with a merge commit, never squashed, so that head stays in `main`'s history. Apps start their train on Monday, `@aragon/aragon-domain` on Tuesday; `@aragon/gov-ui-kit` has no train of its own — every app release start also starts a kit release from the same commit when kit changesets are pending.

Most `packages/*` get no tags or flows of their own and belong to the scope whose release deploys them (a package bundled by exactly one app joins that app's scope; a package shared across scopes stays with its domain owner). The npm-published packages are the exception: `@aragon/gov-ui-kit` and `@aragon/aragon-domain` each own a scope of the same name (`gov-ui-kit`, `aragon-domain`), their own `<pkg>-release.yml` flow and their own `@aragon/<pkg>@x.y.z` tags — finalize creates the GitHub release, and that release (not a deploy) triggers `<pkg>-publish.yml` behind the human-approved `npm-publish` environment. Versions never move in lockstep. A single changeset must never mix packages from different release scopes (changesets refuses mixed ignored/not-ignored changesets, which breaks every scoped flow) — write one changeset per scope, and always bump the scope's first-listed package (the one whose tag deploys the release: `@aragon/assistant-chat` alone would cut an app release whose tag already exists); CI enforces both via `pnpm validate:changesets`. Details, including the app-specific staging ceremony: `apps/app/docs/projectDocs/release-process.md`.

A GovKit source change inside any PR, app feature PRs included, is a release of its own: it needs its own `@aragon/gov-ui-kit` changeset (an app changeset never covers it) and, for any change under `packages/gov-ui-kit/`, a refreshed component registry. `app-development.yml` enforces both on PRs ("Check GovKit changeset", "Check GovKit component registry"); the `gov-ui-kit-changes` rule-skill carries the details when you edit kit source.

### Adding a new workspace — the mappers

Cross-cutting workspace knowledge lives in root-level mappers; register a new workspace there instead of touching individual workflows:

- `.github/filters.yml` — workspace→paths mapper for CI change detection (dorny/paths-filter): gates optional side-deploys (the app itself deploys on every PR/push and needs no filter).
- `.github/release-scopes.yml` — package→release-scope mapper: which packages each release flow versions together. Read by the release workflows and by `pnpm validate:changesets`.
- `pnpm-workspace.yaml` `catalog:` — central version pins for shared tooling/deps; workspaces reference them as `"catalog:"`, bumps happen once at the root (then run the full test fan-out — a catalog bump touches every workspace and triggers releases everywhere).
- Releases: a new deployable workspace gets its own release flow (or joins an existing domain flow) by adding its packages to a scope in `release-scopes.yml` and naming that scope in its `release-start` call — a copy of an existing `<workspace>-release.yml` with its own prefixes; other flows are not touched.

Shared build/test config also extends from the root: `tsconfig.base.json` (workspace tsconfigs `extends` it) and `jest.config.base.js` (node workspaces use `createNodeConfig`, jsdom workspaces spread `baseConfig` + `createTsJestTransform`; `packages/aragon-domain` runs Vitest with its own `vitest.config.ts` instead). Lint/format rules are root-only (`biome.json`); workspace-specific policy lives in a nested `biome.jsonc` that extends the root (`"root": false`, `"extends": "//"`): `apps/app`, `packages/gov-ui-kit`, `packages/aragon-domain`, `packages/assistant-chat`. A nested `files.includes` replaces the root list, so shared exclusions have to be repeated there.

## Where things live

- **Architecture & structure** — `apps/app/docs/projectDocs/projectStructure.md`, `apps/app/docs/projectDocs/pluginEncapsulation.md`, `apps/app/docs/slots/overview.md`
- **Coding standards** — `apps/app/docs/codingGuidelines/codingGuidelines.md`, `apps/app/docs/codingGuidelines/namingConventions.md`. Ultracite (Biome preset) enforces formatting and lint via `pnpm dlx ultracite fix`.
- **Data fetching** — `apps/app/docs/projectDocs/dataFetching.md`
- **Slots system** — `apps/app/docs/slots/`
- **Testing** — `apps/app/docs/projectDocs/testing.md`

## Dialogs

When you add a dialog that uses `TransactionDialog` internally — or that otherwise needs the connected wallet address to be meaningful — pass `requiresWallet: true` in its `*DialogsDefinitions.ts` entry. `DialogRoot` unmounts and closes flagged dialogs when the wallet disconnects, which is what stops a mid-transaction disconnect from crashing the app. Dialogs stacked on top of a flagged dialog should be flagged too, otherwise the child is left orphaned on the stack once its parent closes.

Full wiring conventions (dynamic imports, definitions map, params) live in the `dialog-conventions` rule-skill, which auto-injects when you edit a dialog barrel or definitions map.

## Showing addresses

Show every address with the kit's `AddressOutput` (or `useResolveAddressText`, and `useResolveAddressTexts` for a list, where only text fits; never the `label` of one of the `names` of `useResolveAddress` alone, which may need a warning). It resolves the names from the address book, the DAOs the app has loaded and ENS itself, so do not pass a name the resolver knows (an ENS name read for an address). The one exception is `name` on `AddressOutput` (and `ensName` on `MemberAvatar`) for a name the caller knows and the resolver does not, such as a token symbol, a contract name or a DAO's registered ENS name; never user input. It comes first unless you have a saved name for the address (then that name shows and `name` is listed in the popover): it shows inline and titles the popover, above the resolved names, and it is used only if it passes the checks of a saved name. Pass an entity's name as `name`, not as a separate description line. On an action card, a contract's verified name ("DAO", "SPPRuleCondition") is a label for its type, not the address's name: it shows as text beside the contract's short address (`AddressOutput mode="address"`, no `name`). The route's network comes from the kit's `AddressNetworkProvider`, mounted once in `AddressBookProvider`. In lists that mix networks, pass `chainId` to each address. A value that is not an address (a transaction hash, a permission id, a 32-byte value) takes the kit's `HashOutput`, never `AddressOutput`. Beside an entity's own name (a DAO, a gauge), show its address with `AddressOutput mode="address"` and that name as `name` (it titles the popover unless you have a saved name for the address; the inline text stays the short address), never a plain `truncateAddress` text: `apps/app/src/modules/addressBook/shortAddresses.test.ts` fails outside its short list of string-only places. Do not call `useEnsName` or `useEnsAvatar` from `@/modules/ens` to show an address: `apps/app/src/modules/addressBook/ensReads.test.ts` fails outside its short list of exceptions.

Screens where the user signs, votes, approves or executes must sit inside the kit's `AddressDisplayBoundary`. `TransactionDialog` already does. Its layout (every address under it shows its name and its full address together) is turned off for now by one switch in the kit's `addressDisplayBoundary.tsx`: addresses under it show as anywhere else. A dialog of your own sets `addressDisplayBoundary: true` in its `*DialogsDefinitions.ts` entry, and `DialogRoot` wraps it. Any other signing component wraps itself and goes in `decisionSurfaceRoots` in `apps/app/src/modules/addressBook/signingRoots.test.ts`. That test fails when a file that signs, opens a transaction dialog or renders actions is covered by none of these. It only checks the text of each file. Each root also has a render test of its addresses (`expectSigningAddress` in `apps/app/src/shared/testUtils/addressBookTestUtils.tsx`; a dialog renders through `DialogAddressBoundary` with its definition). While the layout is off, that helper checks the name and the full address in its popover, and only the text check proves the root is wrapped; turning the layout back on means changing the helper back to check the name and the full address together. Most roots have one; these do not yet: `safeCreateTransactionWizard`, `safeMultisigSubmitVote`, `gaugeVoterExitQueueWithdrawDialog`, `capitalDistributorClaimDialog`, `delegateStatementDialog` and the three Aragon profile dialogs (claim subdomain, release alert, rename). Give a new root one.

## Repo layout for agent infra

Two parallel trees, each split into `shared/` (checked in) and `local/` (gitignored):

- `.agents/shared/` — agent-neutral commons: guardrails loader. Rule-skills live at `skills/shared/rules/` (see below). Consumed by any runtime.
- `.agents/local/` — IC-personal agent-neutral stuff (drafts). Personal *skills* belong in `skills/local/` instead — that catalog is gitignored the same way but is synced to your agent discovery roots, so the skills actually reach your agents.
- `.claude/shared/` — Claude-specific shared wiring (the adapter hook). Tiny on purpose.
- `.claude/` (root) — Claude's required fixed paths: `settings.json` (checked in), `settings.local.json` and `CLAUDE.md` (gitignored, IC-personal).

Gitignore exposes `.agents/shared/**` and `.claude/shared/**` (plus `.claude/settings.json`). Everything else is denied. The pattern is symmetric: anything an IC wants to keep to themselves lives somewhere under `local/`.

## Rule-skills

Narrow, prescriptive guardrails scoped by file path. Each rule fires only when the file you're editing matches its `globs` field.

Rules live at `skills/shared/rules/<name>/SKILL.md` — always checked in, never per-IC. A rule that's worth firing on every PR is by definition a shared convention; personal preferences belong in `.claude/CLAUDE.md` or IC settings, not in the rule stream.

The shared loader lives at `.agents/shared/hooks/inject-rules.mjs`. The rule stream stays agent-agnostic; only the proprietary adapter shape differs. Claude Code consumes it via `.claude/shared/hooks/inject-rules.mjs`. Spec: `skills/shared/rules/README.md`.

In plain English: this is a lazy-loaded guardrails system. Instead of putting every subtle convention in the root prompt, we keep narrow rules in Markdown and load only the ones that match the file being edited. Implementation and contract docs live in `skills/shared/rules/README.md` and `.agents/shared/hooks/README.md`.

To author a new rule, copy an existing one in `skills/shared/rules/` and follow the README — the `rule-authoring` rule-skill auto-injects when you edit anything in that folder.

Authorship is bottom-up: when a code review surfaces a non-obvious convention, or you catch yourself fixing the same class of mistake more than once, propose a rule-skill update. Don't pre-write rules speculatively.

## Scripts

The root only carries workspace-wide tasks (turbo fan-out) and root infra:

```sh
pnpm dev          # Dev servers of all workspaces (turbo)
pnpm test         # Jest/Vitest across workspaces (turbo)
pnpm test:coverage  # Same with coverage, merged into coverage/ at the root (lcov + lcov-report/)
pnpm coverage:report  # Re-merge the workspace coverage already on disk
pnpm lint         # Biome check --write (auto-fix)
pnpm lint:check   # Biome check (CI mode)
pnpm type-check   # TypeScript check across workspaces
pnpm test:guardrails  # Guardrails loader + adapter contract tests (root infra)
pnpm dlx ultracite fix  # Format + lint
```

Workspace-specific scripts (e2e, env setup, watch modes, codegen) live in the owning
workspace — run them there: `cd apps/app && pnpm test:watch` (or `pnpm --filter @aragon/app <script>`).

### CI split & Turbo caching

There are two deliberate execution paths in CI, and they must stay that way:

- **Graph tasks** (`type-check`, `lint:check`, `test:coverage`) run **from the repo root** via `turbo run …`. Turbo owns their cache/ordering, so they benefit from local caching and (later) the package graph.
- **`vercel build` and Playwright** run from the repo root via the `deploy-vercel.yml` and `e2e.yml` reusable workflows of `aragon/github-templates` (workspace selected by input); Vercel builds the artifact on the GH runner and uploads it with `deploy --prebuilt` (Vercel never builds from git here). `turbo run build` stays a non-caching passthrough at the root (`cache: false`) because app/assistant artifacts are produced by `vercel build`, not Turbo — except workspace libraries that ship `dist/` (e.g. `@aragon/assistant-contracts`), which override `build` in their package `turbo.json` with `outputs: ["dist/**"]` and `cache: true`. `type-check` / `dev` depend on `^build` so those libraries are compiled before dependents run. `deploy-vercel.yml` also runs `pnpm --filter "{<workspace>}^..." build` before `vercel build`.

Turbo caching is **local only** right now — no remote cache is wired (no `TURBO_TOKEN`/`TURBO_TEAM`). Task inputs are intentionally left at Turbo's default (hash all package files) rather than hand-narrowed globs — correctness over cache-hit-rate — and the root `biome.json` is listed in `globalDependencies` so lint caches invalidate when lint rules change. `lint` itself (`biome check --write`) is not cached: a cache hit only replays the logs and would skip the fixes.
