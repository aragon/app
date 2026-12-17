# Design token review (December 2026)

The working documents of sio's review of the design-token PR (aragon/app#1647), on branch
`aragon-design-tokens-sio`. They explain the four previews in the debug panel and Storybook toolbar (Colour theme
"Next v3 sio" and "Dark v3 sio", Typography "Next v3 sio", Spacing "Sio – Updated") and what is left to do.

**Start with [`11-todo-for-evan.md`](11-todo-for-evan.md)**: the work list, phase by phase, one PR each.

| Doc | What it holds |
|---|---|
| [`05-naming-comparison.md`](05-naming-comparison.md) | Role naming, compared |
| [`06-type-spacing-naming.md`](06-type-spacing-naming.md) | Type and spacing naming |
| [`07-spacing-simplified.md`](07-spacing-simplified.md) | The spacing step model ("Sio – Updated") |
| [`08-spacing-review.md`](08-spacing-review.md) | Spacing review notes |
| [`09-changes-for-evan.md`](09-changes-for-evan.md) | Every change of the branch, in order, with measurements |
| [`10-typography-roles.md`](10-typography-roles.md) | Every type role with its values |
| [`11-todo-for-evan.md`](11-todo-for-evan.md) | The work list after the review |
| [`12-colour-roles.md`](12-colour-roles.md) | Every colour role, Today vs v3 sio |
| [`13-surfaces.md`](13-surfaces.md) | Shadows, radii, borders |
| [`14-motion-and-sidebar.md`](14-motion-and-sidebar.md) | Motion tiers and the sidebar edge |
| [`15-dark-v3-sio.md`](15-dark-v3-sio.md) | The dark theme and its APCA audit |

`scripts/simple-sio.mjs` regenerates the "Sio – Updated" spacing mode:
`node packages/gov-ui-kit/design-system/tokens/review/scripts/simple-sio.mjs packages/gov-ui-kit/design-system/tokens/source packages/gov-ui-kit/design-system/tokens/source/modes/spacing.simple-sio-updated.tokens.json updated`.

These documents are a snapshot for the hand-over; once the phases of `11` are done they can be deleted.
