---
"@aragon/gov-ui-kit": minor
---

Add the "Next v3 sio" typography preview of the design token review (a Geist-like scale in Inter Variable: eight sizes, one line height per size) and the `body-sm` type role, the one small-text role the roles `body-compact`, `supporting`, `label-option` and `control-sm` become in the rename (today's `body-compact` values, not used yet). `Link` no longer sets a type role of its own (`type-supporting`): it takes the size of the text it sits in, so a link in body text or in a definition value is as large as the text around it. Add the `body-lg` type role (the lead paragraph under a page title; today's `body` values, not used yet). The URL line of a `Link` takes `type-caption`. The dotted underline of an address with a popover takes the colour of its text, soft at rest and full on hover and focus. The date of a proposal list item takes `text-surface-secondary`, one step lighter than its title. `Accordion.ItemHeader` and `DataList.ActionItem` take the row padding (`py-inset-item`, today the same value as `py-control-item`). The "Read more" trigger of `Collapsible` sits 4px under the text (`mt-tight`, was `mt-group`); a voting progress name and its status line up on their baseline; a voting stage names itself with `type-title-group` and its stage label lines up with the name. The type of a decoded action field shows as a neutral `Tag` after its name, on the label baseline, instead of "(address)". `Breadcrumbs` put 8px between a link avatar and its label. The helper line of a `DefinitionList.Item` and the URL line of a `Link` take `text-surface-secondary` (was tertiary). `Tag` sets its label in `type-caption` (12 → 14, was `type-supporting`). `AlertInline` centres its icon on the first line of the message (also when it wraps) instead of on the whole block. The index of a decoded array item shows as a neutral `Tag` ("[0]") on the baseline of the item's first label. `DefinitionList.Item` accepts a node as `description`. The address popover lays out its header like a data list row (avatar gap, `type-title-item` title, `type-supporting--compact-meta` source line, 4px between them), uses a ghost edit button and the `shadow-surface-default` shadow. The explorer button of `AddressInput` names itself ("Open in block explorer", the copy `AddressOutput` uses). `ValueBox` shows its value in the field of an input (read-only, the copy and explorer buttons inside on the right, like `AddressInput`) instead of a 12px grey box. Prose (rendered markdown) takes its colours from the semantic roles (text and emphasis primary, numbers secondary, bullets tertiary, links like the app's), one line height for paragraphs and list items, and spacing by relationship (16 between paragraphs, 8 around lists, 4 between items). `Collapsible` with an overlay puts 16px above its "Read less".

Add semantic radius roles (`rounded-surface`, `rounded-control`, `rounded-control-sm`, `rounded-tooltip`, `rounded-round`, `rounded-nested-xs`/`-sm`/`-md`) with today's values, use them in the kit's surfaces and controls (dropdown items take `rounded-nested-sm`), and let raised surfaces and controls transition their colours and shadow instead of `all`.

Add shadow roles named by elevation (`shadow-raised`, `shadow-raised-strong`, `shadow-overlay`, `shadow-modal`, and `shadow-raised-<colour>`, `shadow-raised-<colour>-strong`, `shadow-overlay-<colour>` for accent, success, warning, critical and info) with today's values, and use them in the kit; the size-named roles (`shadow-surface-sm`, `shadow-accent-default` …) stay as deprecated aliases of the same values.

Bring the selected tab underline 8px under its label (`pb-control-lg--fixed-8`, now a kit exception), and draw it in the new `border-surface-selected-tab` role (today the selected colour; neutral in the "Next v3 sio" preview).

`ProposalVoting.Container` takes an optional `name`, shown as a title above the status like a stage header, and `ProposalVoting.BodyContent` makes its `name` optional, so a single-stage proposal reads title first, then status.

The accordion chevron hangs on the header's first line without adding height, so a two-line header keeps even padding; the asset list item shows its fiat value as a caption, 2–4px under the amount; "Next v3 sio" sets the row value to 16/20 so it shares the title line.

The member card spaces by relationship (avatar 8px to the name, 16px to the facts, 2-4px between the facts) and sets its facts as captions; toggles take 12px at the sides on every width.

An input's help text is a caption (14/20) under its label; a stacked empty state with an object illustration adds a 24px spacer at the bottom to balance the air the illustration carries at its top.

A button with a leading icon or spinner takes its label's baseline (a hidden zero-width space beside the icon), so it lines up with text on a baseline row; the zero-width spaces of the accordion chevron stay out of the accessible name.

Add the motion tiers: `transition-state` (colours, borders, shadows; 120ms `ease`) and `transition-motion` (transforms; 200ms ease-out-quad, none under reduced motion), with 120ms `ease` as the default transition. Buttons, toggles, inputs, cards, list items, links and the wallet take `transition-state`; chevrons and the switch thumb `transition-motion`; menu items stay instant.

An accordion item is raised and transitioned like a primary data list item: `shadow-raised` at rest, `shadow-raised-strong` and the hover border on hover, `transition-state`.

Dropdowns and the address popover float with `shadow-overlay`, the elevation of dialogs and tooltips.

The dotted underline of an address with a popover is 2px thick and 4px below the text, so it reads as fewer, clearer dots.

The alert card's message is a `title-item` (was `title-group--alert` in strong) and its description a caption, 2-4px apart, like a list row's title and meta line.

An address pair item is raised like a data list item: `shadow-raised` at rest, `shadow-raised-strong` and the hover border on hover (was `shadow-overlay`), `transition-state`.

The address pair avatar no longer takes a shadow when its item is hovered; only the item lifts.

The surface fades (`gradient-surface-primary-to-b`, `-to-t`: dialog headers and footers, dialog backdrops, the open accordion header) are eased instead of linear; the v3 sio themes end them in the surface they sit on, and Dark v3 sio lifts the primary icon and the skeleton shimmer.

The address pair divider takes the item border role (`border-surface-default`), so it shows on dark as on light.

Add `gradient-body-to-b`, the page colour solid for the top 70 % and then an eased fade, for sticky bars over the page.

The tooltip is at most 20rem wide (or the space available), breaks only overlong strings and evens its lines, with 8px at the sides and 6px above and below; "Next v3 sio" sets its text regular instead of semibold.

The address and hash popover keeps its own width (up to 36rem) over the narrower tooltip, so the full value fits on one line and wraps only on a narrow screen.

Tooltips and popovers keep 8px to the window edge (`collisionPadding`), so on a phone they span the screen less 16px; `Tooltip` takes `hasArrow` (default true) and the address popover drops its arrow; a value box centres its value and top-aligns its copy and explorer buttons, 4px apart, on the first line.

Add the 6px radius primitive (`radius.base`); "Next v3 sio" is less rounded (surface 12, control 6, control-sm, tags and tooltip 4, nested 8 / 4 / 0); tags and the wallet button take the control radii instead of a pill.
