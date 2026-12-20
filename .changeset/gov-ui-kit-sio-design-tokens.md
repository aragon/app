---
"@aragon/gov-ui-kit": major
---

**Breaking:** the size-named shadow roles are removed. Use the role named after the element's job instead; each one has the same value in every theme, except `shadow-surface-2xl`, which has no direct replacement (`shadow-modal` now has the overlay's value).

| Removed | Use instead |
| --- | --- |
| `shadow-surface-sm` | `shadow-raised` |
| `shadow-surface-default` | `shadow-raised-strong` |
| `shadow-surface-md` | `shadow-overlay` |
| `shadow-surface-2xl` | no direct replacement |
| `shadow-accent-sm`, `-default`, `-md`, `-2xl` | `shadow-raised-accent`, `shadow-raised-accent-strong`, `shadow-overlay-accent`, `shadow-modal-accent` |
| `shadow-<status>-sm`, `-default`, `-md` (success, warning, critical, info) | `shadow-raised-<status>`, `shadow-raised-<status>-strong`, `shadow-overlay-<status>` |

The `--shadow-*` variables of the removed roles are gone too.

Add the "Sio" typography preview of the design token review (a Geist-like scale in Inter Variable: eight sizes, one line height per size) and the `body-sm` type role, the one small-text role the roles `body-compact`, `supporting`, `label-option` and `control-sm` become in the rename (12px in Current, the footer's size before Sio, and 14px at every width in Sio, so it stays 2px under `body`). `Link` no longer sets a type role of its own (`type-supporting`): it takes the size of the text it sits in, so a link in body text or in a definition value is as large as the text around it. Add the `body-lg` type role (the lead paragraph under a page title; today's `body` values, not used yet). The URL line of a `Link` takes `type-caption`. The dotted underline of an address with a popover takes the color of its text, soft at rest and full on hover and focus. The date of a proposal list item takes `text-surface-secondary`, one step lighter than its title. `Accordion.ItemHeader` and `DataList.ActionItem` take the row padding (`py-inset-item`, today the same value as `py-control-item`). The "Read more" trigger of `Collapsible` sits 4px under the text (`mt-tight`, was `mt-group`); a voting progress name and its status line up on their baseline; a voting stage names itself with `type-title-group` and its stage label lines up with the name. The type of a decoded action field shows as a neutral `Tag` after its name, on the label baseline, instead of "(address)". `Breadcrumbs` put 8px between a link avatar and its label. The helper line of a `DefinitionList.Item` and the URL line of a `Link` take `text-surface-secondary` (was tertiary). `Tag` sets its label in `type-caption` (12 → 14, was `type-supporting`). `AlertInline` centers its icon on the first line of the message (also when it wraps) instead of on the whole block. The index of a decoded array item shows as a neutral `Tag` ("[0]") on the baseline of the item's first label. `DefinitionList.Item` accepts a node as `description`. The address popover lays out its header like a data list row (avatar gap, `type-title-item` title, `type-supporting--compact-meta` source line, 4px between them) and uses a ghost edit button. The explorer button of `AddressInput` names itself ("Open in block explorer", the copy `AddressOutput` uses). `ValueBox` shows its value in the field of an input (read-only, the copy and explorer buttons inside on the right, like `AddressInput`) instead of a 12px gray box. Prose (rendered markdown) takes its colors from the semantic roles (text and emphasis primary, numbers secondary, bullets tertiary, links like the app's), one line height for paragraphs and list items, and spacing by relationship (16 between paragraphs, 8 around lists, 4 between items). `Collapsible` with an overlay puts 16px above its "Read less".

Add semantic radius roles (`rounded-surface`, `rounded-control`, `rounded-control-sm`, `rounded-tooltip`, `rounded-round`, `rounded-nested-xs`/`-sm`/`-md`) with today's values, use them in the kit's surfaces and controls (dropdown items take `rounded-nested-sm`), and let raised surfaces and controls transition their colors and shadow instead of `all`.

Add shadow roles named by elevation (`shadow-raised`, `shadow-raised-strong`, `shadow-overlay`, `shadow-modal`, and `shadow-raised-<color>`, `shadow-raised-<color>-strong`, `shadow-overlay-<color>` for accent, success, warning, critical and info) with today's values, and use them in the kit. They replace the size-named roles, which are removed (see above).

Bring the selected tab underline 8px under its label (`pb-control-lg--fixed-8`, now a kit exception), and draw it in the new `border-surface-selected-tab` role (today the selected color; neutral in the Sio themes).

`ProposalVoting.Container` takes an optional `name`, shown as a title above the status like a stage header, and `ProposalVoting.BodyContent` makes its `name` optional, so a single-stage proposal reads title first, then status.

The accordion chevron hangs on the header's first line without adding height, so a two-line header keeps even padding; the asset list item shows its fiat value as a caption, 2–4px under the amount; the Sio typography sets the row value to 16/20 so it shares the title line.

The member card spaces by relationship (avatar 8px to the name, 16px to the facts, 2-4px between the facts) and sets its facts as captions; toggles take 12px at the sides on every width.

An input's help text is a caption (14/20) under its label; a stacked empty state with an object illustration adds a 24px spacer at the bottom to balance the air the illustration carries at its top.

A button with a leading icon or spinner takes its label's baseline (a hidden zero-width space beside the icon), so it lines up with text on a baseline row; the zero-width spaces of the accordion chevron stay out of the accessible name.

Add the motion tiers: `transition-state` (colors, borders, shadows; 120ms `ease`) and `transition-motion` (transforms; 200ms ease-out-quad, none under reduced motion), with 120ms `ease` as the default transition. Buttons, toggles, inputs, cards, list items, links and the wallet take `transition-state`; chevrons and the switch thumb `transition-motion`; menu items stay instant.

An accordion item is raised and transitioned like a primary data list item: `shadow-raised` at rest, `shadow-raised-strong` and the hover border on hover, `transition-state`.

Dropdowns and the address popover float with `shadow-overlay`, the elevation of dialogs and tooltips.

The dotted underline of an address with a popover is 2px thick and 4px below the text, so it reads as fewer, clearer dots.

The alert card's message is a `title-item` (was `title-group--alert` in strong) and its description a caption, 2-4px apart, like a list row's title and meta line.

An address pair item is raised like a data list item: `shadow-raised` at rest, `shadow-raised-strong` and the hover border on hover (was `shadow-overlay`), `transition-state`.

The address pair avatar no longer takes a shadow when its item is hovered; only the item lifts.

The surface fades (`gradient-surface-primary-to-b`, `-to-t`: dialog headers and footers, dialog backdrops, the open accordion header) are eased instead of linear; the Sio themes end them in the surface they sit on, and Sio – Dark lifts the primary icon and the skeleton shimmer.

The address pair divider takes the item border role (`border-surface-default`), so it shows on dark as on light.

Add `gradient-body-to-b`, the page color solid for the top 70 % and then an eased fade, for sticky bars over the page.

The tooltip is at most 20rem wide (or the space available), breaks only overlong strings and evens its lines, with 8px at the sides and 6px above and below; the Sio typography sets its text regular instead of semibold.

The address and hash popover keeps its own width (up to 36rem) over the narrower tooltip, so the full value fits on one line and wraps only on a narrow screen.

Tooltips and popovers keep 8px to the window edge (`collisionPadding`), so on a phone they span the screen less 16px; `Tooltip` takes `hasArrow` (default true) and the address popover drops its arrow; a value box centers its value and top-aligns its copy and explorer buttons, 4px apart, on the first line.

Add the 6px radius primitive (`radius.base`); Sio is less rounded (surface 12, control 6, control-sm and tooltip 4, nested 8 / 4 / 0); the wallet button takes the control radius instead of a pill.

Add the `control-avatar` radius role for a control that shows only an avatar: the control radius in Current, round in Sio. Below `md` a signed-in `Wallet` shows only its round avatar and takes it, so in Sio the button is round around the avatar instead of a square around a circle; on desktop it stays boxy.

Add the transitional `inset-dialog` spacing role (with `inset-dialog--fixed-12` and `inset-dialog--fixed-8`; removed again when spacing moves to the step model) and the `gap-tight--2-16` exception; `Dialog`, `DialogAlert` and `RadioCard` use them instead of `inset-surface` and raw classes, at today's values. Add the "Sio" spacing preview of the design token review.

Tags are fully rounded again, and every fully rounded corner (tags, avatars, radio, switch, spinner, progress bar, status dots, skeletons) takes the new `round` radius role (`rounded-round`, which replaces the unused `pill` role) instead of a primitive class.

Dialog and DialogAlert take the `shadow-modal` role instead of `shadow-overlay`. `shadow-modal` now has the same value as `shadow-overlay`, so nothing looks different; the role names now say what each layer is.

Document the semantic tokens in Storybook: an overview and one page each for color, typography, spacing, radius, shadows and motion, generated from the token source and showing every theme side by side. Every semantic token now has a "Use for…" description. The docs pages no longer add classes to the published `build.css`; `bg-primary-500`, which only a docs example used, is no longer in it.

The generated token CSS now carries each token's description as a comment above its variable, so you can read what a role is for in the CSS itself. Values and the compiled `build.css` are unchanged.

Add the `bg-critical-solid-tooltip` role, the bubble and arrow of the critical `Tooltip`, like the other status tooltips. It has today's value (`critical-300`), so the tooltip looks the same.
