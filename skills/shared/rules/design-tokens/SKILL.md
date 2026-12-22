---
name: design-tokens
description: GovKit tokens are a published contract generated from DTCG JSON — edit the source, regenerate, describe usage, and release every removed or renamed role as a major.
globs: packages/gov-ui-kit/design-system/tokens/source/**, packages/gov-ui-kit/scripts/tokens/**
kind: rule
---

# design-tokens

Every role is a public class and CSS variable of `@aragon/gov-ui-kit` (`bg-surface-primary` reads `--guk-bg-surface-primary`), used by name in the kit, the app, `assistant-chat` and `apps/docs`. The JSON under `design-system/tokens/source/` is the only source of truth; everything else is generated from it. Reuse a role before adding one, and give every role a usage-first `$description` ("Use for …", naming the components that take it).

## Canon

- `packages/gov-ui-kit/design-system/tokens/README.md` — "Changing a token", the role sections (Semantic colours, Typography roles, Spacing roles), "Exceptions stay where they are", "Removing or renaming a role".
- `packages/gov-ui-kit/AGENTS.md` — Hard Rules: "Design tokens are generated", "No new uses of an exception", "Removing or renaming a token".

## In the same PR

- **The JSON and the generated files together.** Run `pnpm tokens:generate` in the kit; never hand-edit `src/theme/tokens/<layer>/`, `design-system/tokens/{app,preview}/` or `variables.json` (`pnpm test` fails on a stale file). `exception-uses.json` changes only through `exceptionUses.mjs --write`, and `pnpm test:exceptions` fails on a new exception use.
- **The kit changeset and the registry refresh** for the regenerated `src/` CSS: see the `gov-ui-kit-changes` rule.
- **A removed or renamed role or variable is a major**: move every use first, then a `major` kit changeset with an old → new table. Root `pnpm test:removed-tokens` fails without it.
- **CODEOWNERS** (`@aragon/app-team`) reviews every token change.

## Non-obvious

- **A new role needs its Sio value, and nothing checks it.** A typography role goes into `modes/typography.next.tokens.json` too; a color or spacing role goes into its mode documents only where Sio differs, otherwise the preview silently keeps the default; an exception follows its role by the `preview` rule in its `<layer>.config.json`.
- **Descriptions are parsed.** The Storybook token pages read a color alias's role from a last sentence "Follows <role>." (`semantic/colors.mdx`) and a nested radius role's gap from "<n>px gap" (`semantic/radius.mdx`). The app's role inspector (`roleInspectorUtils.ts`) and `.storybook/tokenDocs/tokenSource.ts` read `variables.json`, so keep its shape.
- **Review the generated diff** for changes your edit did not cause; regenerate from source rather than patch them.
- **After a merge or rebase from the base branch, regenerate instead of hand-merging generated files**: take theirs, run `pnpm tokens:generate`, rebuild the kit, then `registry.mjs extract` and `selection-guide.mjs generate`.
