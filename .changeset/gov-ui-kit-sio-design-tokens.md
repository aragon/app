---
"@aragon/gov-ui-kit": major
---

**Breaking:** the size-named shadow roles and their `--shadow-*` variables are removed. Use the elevation roles below, which have the same values; `shadow-surface-2xl` has no replacement, and `shadow-modal`, which `Dialog` and `DialogAlert` now use, has the overlay's value.

| Removed | Use instead |
| --- | --- |
| `shadow-surface-sm`, `-default`, `-md` | `shadow-raised`, `shadow-raised-strong`, `shadow-overlay` |
| `shadow-surface-2xl` | no direct replacement |
| `shadow-accent-sm`, `-default`, `-md`, `-2xl` | `shadow-raised-accent`, `shadow-raised-accent-strong`, `shadow-overlay-accent`, `shadow-modal-accent` |
| `shadow-<status>-sm`, `-default`, `-md` (success, warning, critical, info) | `shadow-raised-<status>`, `shadow-raised-<status>-strong`, `shadow-overlay-<status>` |

Also visible with today's tokens: `Link` no longer sets a type role and takes the size of the text around it; `Tag` labels and input help text take `type-caption`, a step smaller; the selected tab underline sits closer to its label; and controls and raised surfaces transition only their colors, borders and shadow, no longer `all`.

New: the radius roles (`rounded-surface`, `rounded-control`, `rounded-control-sm`, `rounded-control-avatar`, `rounded-tooltip`, `rounded-round`, `rounded-nested-xs`/`-sm`/`-md`), the `body-sm` and `body-lg` type roles, `border-surface-selected-tab`, `bg-critical-solid-tooltip`, `gradient-body-to-b`, the `inset-dialog` spacing role, `transition-state` and `transition-motion` with 120 ms `ease` as the default transition, `Tooltip.hasArrow`, `name` on `ProposalVoting.Container`, a node `description` on `DefinitionList.Item`, and the Sio token modes.
