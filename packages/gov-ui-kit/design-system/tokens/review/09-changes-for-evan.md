# Spacing: what changed on `aragon-design-tokens-sio`

> **What to do next:** `11-todo-for-evan.md` is the work list after this branch (typography, spacing, colour, surfaces
> consolidation, phase by phase, with every class and its replacement).

For the review of aragon/app#1647 (Evan). Two kinds of change, to approve separately.

## 1. Structure: no visual change without a preview

Raw spacing classes in the page shell, the wizards, the explore hero, the sidebar switchers, `Dialog`,
`DialogAlert` and `RadioCard` became spacing roles or exceptions **whose default values are exactly today's
values**. Verified in the local app with no preview mode at 375, 800, 1100 and 1440 px (the app uses container
queries, so the values follow the content width as before).

| Where | Before | After |
|---|---|---|
| `shared/components/container` | `lg:px-10` | `lg:px-inset-page--fixed-40` |
| `shared/components/page/pageMain` | `pt-6 pb-10 md:pb-20 lg:px-28` | `pt-inset-page--fixed-24 pb-inset-page--40-80 lg:px-inset-page--fixed-112` |
| `shared/components/page/pageContent` | `gap-10 pb-20 md:gap-16 lg:gap-10 xl:gap-16` | `gap-layout--40-64 pb-inset-page--fixed-80 lg:gap-layout--fixed-40 xl:gap-layout--40-64` |
| sidebar switchers (3 files) | `p-2` | `p-inset-tight--fixed-8` |
| `navigationWizard` | `p-4` | `p-inset-surface-flat--fixed-16` |
| `governanceStagesField` | `p-4 md:p-12` | `p-inset-surface--16-48` |
| `wizardDetailsDialog` | `px-12 py-10 md:px-6` | `px-inset-surface-wide--48-24 py-inset-surface-wide--fixed-40` |
| explore hero container | `py-10 md:px-6 md:py-12` | `py-inset-page--40-48 md:px-inset-page` |
| kit `Dialog`, `DialogAlert` | `inset-surface` (shared with cards) | new role `inset-dialog`, same values, plus `inset-dialog--fixed-12` / `--fixed-8` |
| kit `RadioCard` | `gap-x-0.5 md:gap-x-4` | `gap-x-tight--2-16` |
| page header (2 rows) | `gap-10 md:gap-16 lg:gap-10 xl:gap-16`, `lg:gap-10 xl:gap-16` | `gap-layout--40-64 lg:gap-layout--fixed-40 xl:gap-layout--40-64` |
| kit `EmptyState` (stacked) | `p-6 md:p-12` | `p-inset-surface--24-48` |
| token and lock-to-vote governance setup | `gap-6 md:gap-3` | `gap-group--24-12` |
| workspace empty-state cards (2) | `py-10` | `py-inset-surface-wide--fixed-40` |
| loading placeholders (3) | `py-20` | `py-inset-page--fixed-80` |
| landing page sections (2) | `px-6 pt-6 pb-5 md:px-12 md:py-12 xl:px-[72px]`, `px-6 pt-6 md:px-0 md:pt-0 md:pl-12 xl:pl-[72px]` | `px-/pt-inset-page--24-48 pb-inset-page--20-48 xl:px-inset-page--fixed-72`, `pt-/pr-inset-page--24-0 pl-inset-page--24-48 xl:pl-inset-page--fixed-72` |
| kit `DataListFilter` | `m-1`, `p-2.5` | `mx-/my-inset-tight--fixed-4`, `p-inset-tight--fixed-10` |
| DAO home button, kit `Wallet`, kit `InputFileAvatar` | `p-1` | `p-inset-tight--fixed-4` |
| navigation trigger | `p-[3px]` | `p-inset-tight--fixed-3` |
| workspace switcher (DAO nav) | `py-1.5 pl-1.5 md:py-2 md:pl-2` | `py-inset-nav--6-8 pl-inset-nav--6-8` |

- New tokens: kit role `inset-dialog` and exceptions `inset-dialog--fixed-12`, `inset-dialog--fixed-8`,
  `gap-tight--2-16`; app exceptions `inset-page--fixed-24|40|80|112`, `inset-page--40-48`, `inset-page--40-80`,
  `gap-layout--40-64`, `gap-layout--fixed-40`, `inset-surface--16-48`, `inset-surface-wide--48-24`,
  `inset-surface-wide--fixed-40`.
- The previews New, Looser and Compact keep today's behaviour: dialogs take their `inset-surface` values there, the
  new exceptions their defaults (the generator test "in looser no spacing value is tighter…" guards it).
- 30 `biome-ignore lint/plugin/noPrimitiveSpacing` comments are gone; 35 remain, all component geometry (optical nudges, centring a small button in a large field, avatar overlaps, the switch track) or the debug panel; the explore hero's pull-up by the header height
  (`mt-[-72px] … md:-mt-24`) stays raw on purpose.
- Changesets: `@aragon/gov-ui-kit` minor (new role and exceptions), `@aragon/app` patch. Component registry
  re-extracted (evidence hashes of the touched kit files).

**`inset-dialog` is transitional, by intent.** It is a component-specific role, which the step model avoids; it
exists only because a preview maps values by token name, and dialogs shared `inset-surface` with cards. In the rename,
dialogs take a plain step (`p-inset-xl`) and `inset-dialog` with its two exceptions is deleted. Its `$description`
says so.

These exception names still carry values (`--fixed-40`), like every exception today. They exist so the previews
reach these places; the step model (`07-spacing-simplified.md`) removes them in the rename.

**One deliberate change outside the previews:** the workspace account rows (`WorkspaceAccountItem`) took
`gap-related` (12) between avatar and text, while every other list row takes `gap-related--12-16`; they now take
`gap-related--12-16` too, so on desktop the avatar gap grows from 12 to 16 like the other rows.

## 2. Proposal: only in the debug panel's spacing previews

"Sio – Normal" and "Sio – Updated" (debug panel › Spacing) map every spacing name, including the new ones, onto the
step model: gap 4 / 8 / 16 / 24, inset 4 / 8 / 12 / 16 / 24, layout margin 16 → 24 and region 32 → 40 (Updated). With
the structure above, the page shell and dialogs now follow too: dialogs get 24 at the sides, the page frame the
layout steps. Rationale and measurements: `07-spacing-simplified.md` (sections 3 and 8) and `08-spacing-review.md`.

The page top padding maps to `layout-region` (40 → 48 in Normal, 32 → 40 in Updated), as the bottom does (decided
with sio, 16.12.2026); the wizard's narrow column (112px gutter) keeps its value.

# Typography: what changed on `aragon-design-tokens-sio`

## 1. Proposal: the "Next v3 sio" typography preview

Debug panel › Typography › "Next v3 sio" (also in Storybook). It started as a copy of Next v2 and is now a scale
modelled on [Vercel Geist](https://vercel.com/geist/typography), checked against the emil-typography rules on the
rendered pages. The values live in `modes/typography.next-v3-sio.tokens.json` and its entry in
`typography.config.json`; every role with its value today and in the preview: `10-typography-roles.md`.

- **One family, Inter Variable.** Its optical-size axis sets the text cut at small sizes and the display cut for
  titles by itself (`font-optical-sizing: auto`); Inter Display alone looked cramped and small at 14. Sora read about
  18% wider at the same size (measured) and broke the title hierarchy. `--font-sans` follows in this preview, so text
  without a role no longer falls back to Manrope.
- **Eight sizes** (12, 14, 16, 18, 20, 24, 32, 48), one line height per size. Weight by kind: `display`, `stat`,
  `label`, `tooltip` 600; titles 500 (as in Geist); text 400. Tracking only from 24px.
- **What grows at md:** titles, display and stat one step; small text too, `body-sm` 14 → 16 and `caption` 12 → 14,
  so running text on desktop is 16 like today. `body` stays 16.
- **One small-text role, `body-sm`.** `body-compact`, `supporting`, `label-option` and `control-sm` had the same values
  and now all take those of `body-sm`. `body-sm` is a new role in `typography.tokens.json` (today's `body-compact`
  values, no component uses it yet), so the rename can move the four onto it.
- **Exceptions follow their role**, with these rules: `supporting--body-size` → `body` (term and value of a
  definition list stay the same size); `caption--definition-description`, `caption--compact-label`,
  `caption--list-date`, `caption--framework-leading` → `caption` (helper lines, stat labels and list dates one step
  below their value); `title-section--inline-empty-state` → `title-group` (an empty state in a card is a card title).

## 2. One kit change: `Link` takes the size of its text

`Link` set its own `type-supporting` (14 → 16 today, 14 in the preview), so a link stood smaller than the body text
or the definition value around it ("0x899d…437c", "March 2023", the resources links). It now sets no type role and
inherits the size of the text it sits in: in body text 16, in a meta line (footer, "by …") as small as that line.
Today a link with no smaller text around it grows from 14 to 16 on mobile.

## 3. One app change: the text of a workspace account row

`WorkspaceAddressRow` puts `gap-y-tight--2-4` between the account name and its network line (it had none), the gap
the transaction rows already have; `gap-xs` in the step model.

## 4. Colour and smoothing in the "Next v3 sio" previews

- **Navigation, neutral only** (colour theme "Next v3 sio"): default label `gray.600`, icon `gray.400`; hover label
  `gray.800`, icon `gray.600`, background `gray.100`; press label `gray.900`, icon `gray.800`; current page label
  `gray.900`, icon `gray.700`, background `gray.100`. Hover and selected backgrounds were `gray.50`, the colour of the
  sidebar itself, so neither showed. Side effects in the preview: every `icon-surface-default` icon is one step
  lighter, `bg-surface-hover` one step stronger.
- **Code** (`NavigationLinksItem`): the current page's icon takes the new app alias `icon-surface-selected` (today
  `color.primary.400`, as `icon-accent-selected` was), other icons take `group-hover:icon-surface-hover` (today they
  darken from `neutral.300` to `neutral.500` on hover), and the current page keeps its label colour on hover.
- **Font smoothing:** the typography preview sets `-webkit-font-smoothing: antialiased` (and the Firefox equivalent)
  on the root, as Vercel does; without it macOS draws every weight heavier. For the kit: set it once on the root
  (Tailwind `antialiased`), see `11-todo-for-evan.md`.

## 5. Further changes from the review of the rendered pages (17.12.2026)

- **Type roles:** new `body-lg` in `typography.tokens.json` (today's `body`, unused); in "Next v3 sio" it is 16/24 →
  18/28 and `body--framework-leading` (the lead under a page title) follows it. `caption--framework-leading` (stat
  labels) follows `body-sm` (14 → 16) so the label is one step closer to its 24px figure.
- **Kit:** the URL line of `Link` takes `type-caption` (it shared `caption--framework-leading` with the stat labels);
  the dotted underline of an address trigger (`valuePopover.tsx`) is `decoration-current/40`, full on hover and focus,
  offset 3px, so it follows the text colour of a linked address too.
- **App:** `Container` stops single-column pages at 800px of content (a reading width) below `lg` (padding outside; from `lg` the
  two-column page keeps 1280px); `PageAsideCard` puts 8px between title and content (`gap-related--fixed-8`, was
  `gap-group` 16, the same as the card padding); the workspace switcher subtitle and the gauge voting label take
  `type-caption`.

- **Data list items** ("Sio – Updated"): 16 on every side (`inset-item` y → `inset-lg`), as they are cards; 16 × 12
  looked unbalanced. **Kit:** the date of a proposal list item takes `text-surface-secondary`.

- **Kit:** `Accordion.ItemHeader` and `DataList.ActionItem` take `py-inset-item` instead of `py-control-item` (same
  value today), so accordion rows such as the workspace transactions follow the card padding of the previews too.
- **App:** `Page.Main` offers a slot beside its header actions (`PageMainHeaderSlotContext`); the dropdown of
  `PluginFilterComponent` renders into it at the size of the actions (`md`). The workspace proposals and members
  pages lose the row the filter took; on narrow screens the actions wrap under the title.

- **Kit, proposal page:** `Collapsible` puts its "Read more" trigger right under the text (`mt-group` → `mt-tight`, 4px),
  so it reads as the next line; `ProposalVotingProgressItem` aligns name and status on the baseline (16/20 next to
  16/24 sat 2px apart); `ProposalVotingStage` aligns the stage label with the name on the baseline (it had `mt-tight`
  on top) and names the stage with `type-title-group` (was `title-item--unstepped`; today 18 → 20 at md).

- **Decoded actions:** the type of a field is a neutral `Tag` after its name, on the label baseline, without
  parentheses (kit). In the previews,
  `border-surface-primary` is `gray.200` (it was `gray.50`, invisible on white), `label` grows 14 → 16 at md so a
  field label is never smaller than its help text, and `title-group--voting-body` follows `title-item` (a body inside
  a stage sits below the stage title).

- **Breadcrumbs:** 8px between a link avatar and its label (`gap-x-tight--fixed-8`, was `gap-x-tight--4-6`). In the
  preview, `label` is 500 (600 read heavy).

- **Helper lines and tags (kit):** the helper line under a definition value and the URL line of a `Link` take
  `text-surface-secondary` (tertiary read too faint next to a 16px link); `Tag` labels take `type-caption` (12 → 14,
  was `type-supporting` 14 → 16), so a tag sits below the text beside it as in Geist. Today tags get one step smaller;
  sio is not fully sure about the tag yet, worth a look in review.

- **Inline alerts (kit):** `AlertInline` centres its icon on the first line of the message (a zero-width line box
  around the icon), so a wrapped message keeps the icon at its first line. In the previews the alert text is 16/22 from
  md (`font.leading.snug`, an explicit value for `supporting--inline-alert`) and every status icon is one step lighter
  than its text (`palette.*.600`, all at least 3:1 on white).
- **App:** the SPP voting body breakdown hides its section when it is empty (`empty:hidden`).

- **Machine values:** the index of a decoded array item is a neutral `Tag` ("[0]") on the baseline of the item's first
  label (kit); `DefinitionList.Item` takes a node as `description` (widened from string) so the app sets the permission
  id and its name ("ROOT_PERMISSION") in `type-mono`.

- **Address popover (kit):** header laid out like a data list row (12 → 16 gap to the avatar, `type-title-item`,
  source line `supporting--compact-meta`, 4px apart), ghost edit button, `shadow-surface-default` (was `sm`). `ValueBox` now draws
  its value in the field of an input (`InputContainer`, locked look) with copy and explorer inside on the right, like
  `AddressInput`; the value stays text, so it reads, selects and copies as before. `AddressInput` itself is not used:
  it lives in `modules` and needs wagmi, while `AddressOutput` is in `core`.
- **Name dialog (app):** a fixed address shows in a locked `AddressInput` (`disabled`), so it reads as the address
  field of the add flow. The explorer button of `AddressInput` now names itself ("Open in block explorer", from the
  `AddressOutput` copy); the copy button already had one through `Clipboard`.

- **Footer (app):** `type-body-sm` instead of `type-caption--unstepped` (12px fixed today, 14 → 16 now; 16 in the
  preview), the first component on the new small-text role. The logo beside "Powered by" goes from `xs`
  (16px) to `sm` (24px): its wordmark is 18 of the logo's 40 units, so its capitals (10.8px) now sit at the cap height
  of the 16px text (11.6px). From `md` the footer is one line in three parts: "Powered by" left, the links in the true middle,
  the notices right (a `1fr auto 1fr` grid, `gap-x-group` 16 at least; about 650px, md leaves 720); narrower, they
  stack 8px apart, centred. In the preview, `caption--footnote` (the count next to "More") follows
  `body-sm`, the size of the button beside it.

- **Prose (kit, `prose.css`):** the plugin's colours come from the roles (`--tw-prose-*` set to `text-surface-*` and
  `text-link-default`; `!important` because the plugin's own `prose-neutral` comes later); `strong`/`em` no longer forced
  to `text-neutral-500` (bold read lighter than the text); links as in the app (link colours, no underline, the text's
  weight); list items share the paragraph line height (24, was 28) and spacing goes by relationship: 16 between
  paragraphs, 8 around a list, 4 between items and before a nested list. `Collapsible` with an overlay puts 16px
  (`mt-group`) above "Read less"; inline (the page lede) it stays 4.

- **Workspace switcher (app):** horizontal padding `pl-control-md` (12, next to the round avatar) and `pr-control-lg`
  (16, after the text), was 6 → 8 and 8 → 12, which read tight in the previews (both 8 there). The workspace and
  account selectors in the navigation take the padding and avatar gap of a data list row (`p-inset-item-flat--fixed-16`,
  `gap-related--12-16`; was 8 with a 12 gap after a 44px avatar slot, so text sat 24px from a single avatar). The user menu items drop their
  own 12 × 8 inset and 32px icon slot for the kit item's inset and a 16px icon, 8px to the label: 44px like the sidebar
  links (was 48). The mobile navigation dialog has 16px on every side (`py-inset-nav-bar--fixed-16`, was 32 on top).

Open, for the kit itself: `text-wrap: balance` on the title roles and `font-synthesis: none` belong in
`typeRoles.css`.

## Surfaces, step 1 (preview only, 17.12.2026)

- New `modes/shadows.next-v3-sio.tokens.json`, chained after `shadows.tokens.json` for `next-v3-sio`: every shadow
  is a two-layer stack (contact, ambient); the 1px ring is left out while components still draw a border, because
  ring + border read as a soft double edge (sio, 17.12.2026). The ring joins in the rename phase with the borders gone. Neutral `sm` = raised, `default` = raised-hover, `md` =
  overlay, `2xl` = modal, in black; coloured `sm`/`default`/`md` keep their colour (`palette.<colour>.700`) with the
  same stack. Values and rationale: `13-surfaces.md`.
- `border.surface.{primary,secondary,default,hover}` are translucent black (8/8/10/16 %) in `semantic.next-v3-sio`.

## Surfaces, step 2 (kit, 17.12.2026)

- Semantic radius roles in `semantic.tokens.json` → `src/theme/tokens/semantic/radius.css`: `surface`, `control`,
  `control-sm`, `tooltip`, `pill`, `nested-xs`/`-sm`/`-md`. Default values = today's look (12/12/8/4/full/12/12/12);
  `modes/radius.next-v3-sio.tokens.json` sets surface 16, tooltip 8, nested-xs 12, nested-sm 8, nested-md 4.
- Kit components moved to the roles: cards, accordion, alert card, data list items and filter, dialogs (+ header and
  footer), dropdown container and group, checkbox/radio cards, popover, address pair, decoder field, voting progress
  box, transaction summary → `surface`; buttons md/lg, input field, wallet → `control`; sm buttons, toggle →
  `control-sm`; tooltip → `tooltip`; dropdown items → `nested-sm`. Left: progress bar, tab trigger, skeletons, focus
  outlines (`rounded-md` of link, checkbox, inline alert), the radio card's own `md:rounded-2xl`.
- `transition-all` → `transition` on buttons, inputs, cards, data list items, toggle, wallet (colours and shadow only).
  Collapsible and search input keep `all` (they animate size).
- Generator test "a changed token makes its file stale" mutates `radius.3xl` now (`radius.md` feeds a preview role).
- Open for the app: about 100 `rounded-xl`/`rounded-lg` in `apps/app` still use primitives, so app-built cards stay 12
  in v3 sio; move them to the roles in the rename phase.
- Not changed: the input inside the field keeps the field's radius; its background is transparent, so the 1px offset
  never shows.

## Surfaces, step 3 (kit + app, 17.12.2026)

- Shadow roles named by elevation in `semantic.tokens.json`: `raised` (= `neutral-sm`), `raised-strong` (= `neutral`),
  `overlay` (= `neutral-md`), `modal` (= `neutral-2xl`), and per colour (accent, success, warning, critical, info)
  `raised-<c>`, `raised-<c>-strong`, `overlay-<c>`, plus `modal-accent`. Values are today's; `shadow-raised-strong` is
  the doc's "raised-hover" (renamed because the card and the transaction summary also use it at rest).
- The size-named roles (`surface.sm`, `accent.default` …) stay, with the same primitive values and a "Deprecated: use
  …" description: Tailwind inlines a shadow role's value into its class, so an alias to the new role would make the
  old class depend on a variable a consumer may not emit. Remove them in a major release.
- 121 shadow classes in 66 kit and app files renamed by value (`shadow-surface-sm` → `shadow-raised`,
  `hover:shadow-surface-default` → `hover:shadow-raised-strong`, `shadow-accent-default` → `shadow-raised-accent-strong`,
  `shadow-*-md` → `shadow-overlay-*` …). Primitive shadow classes in the app (`shadow-primary-lg`,
  `shadow-primary-xl`, `shadow-neutral-lg`) are left; they have no role yet.
- App radii: surfaces built in the app → `rounded-surface` (permission cards, strategy details, stage fields, deposit
  and safe review boxes, permission list rows, status alert, gauge boxes, voting breakdowns, stat card, transaction
  status), controls → `rounded-control` (asset and network inputs, the voting option toggle, sidebar links, the
  autocomplete menu that joins its input), the workspace switcher → `rounded-control-sm`. A `rounded-xl` passed to the
  kit's `Card`/`DataList.Item` is dropped (the kit sets the role). Left on primitives: debug tools (role inspector,
  spacing overlay, token alias page), the landing page and DAO marketing headers, the permissions graph, skeletons,
  chips, code blocks.
- **Borders as rings: not done.** The surface borders are translucent black in v3 sio since step 1, which composites
  exactly like a 1px ring shadow; swapping them for a ring would also need ringless shadow roles for inputs (which keep a
  border for WCAG 1.4.11) and changes the layout box. No visible gain for that cost; revisit only if a surface needs
  its edge outside the box.

## Tabs (kit, 17.12.2026)

- `tabsTrigger`: bottom padding `pb-control-lg--fixed-8` (top stays `pt-control-lg`), so the selected underline sits
  8px under the label instead of 12px; the trigger is 40px high. The exception `control-lg--fixed-8` moved from
  `app.tokens.json` to the kit's `spacing.tokens.json` (same values; the app's uses keep working).
- New colour role `border.surface.selected-tab` for the underline (today `color.primary.400`, as before; v3 sio
  `palette.gray.500`, 4.7:1 on white; gray.800 read too strong for sio, gray.400 fails 3:1): neutral like the navigation, so the selected
  state reads by weight of the line, not by an accent.
- Gap from the tab row to the panel stays 16 (`gap-group-stepped`); it shrinks visually by 4px through the shorter
  trigger.

## Voting card order and sidebar account (17.12.2026)

- Kit: `ProposalVoting.Container` takes an optional `name` (title-group, then the status below, as in a stage header);
  `ProposalVoting.BodyContent` makes `name` optional and drops its title row without name and brand. The app's
  single-stage terminal passes the plugin name to the container, not the body, so the card reads name → status → tabs
  like a multi-stage stage.
- App: the sidebar Connect button is `size="lg"` (48px). The signed-in account trigger gets `h-control-lg` (fixed 48:
  before, 2 border + 16 padding + 32 avatar = 50, and with a name two lines grew it further); its name line is
  `type-control` (16/20) and the address `type-caption`, so both lines (40px) fit inside. Not checked live: needs a
  connected wallet.

## Workspace list rows (app, 17.12.2026)

- `WorkspaceListItemSummary` (transactions, to-dos) is a baseline row: value, tag and, through the kit accordion
  header's `items-baseline`, the chevron sit on the title's first line, as in the proposal action accordion; the
  avatar is wrapped `self-center` and stays centred on the row. Measured: value and chevron centres within 1px of the
  title line.
- Sidebar workspace and account selectors: fixed `h-16` (64px) instead of `min-h-row` (56, overridden by the 16px
  padding to 64 for one line and 77 for two); name `type-control` (16/20, 400), address `type-caption` (14/20 at md)
  in `text-surface-secondary`, so the two-line trigger matches the one-line one in height and no longer reads heavy.
  `h-16` is a number class: no height role fits 64 yet (`row` is 56).

## List row alignment, follow-up (17.12.2026)

- Why the transaction rows drifted after the baseline change: on a shared baseline, anything taller than the 20px title
  line pushes the row down — the 24px chevron, the 24px tag and the 16/24 row value. Measured: text 19px from the top,
  16px from the bottom.
- Kit `AccordionItemHeader`: the chevron sits in a zero-height box (`max-h-0`, a zero-width space for the baseline), so
  it centres on the first line and overflows it instead of adding height. Applies to every accordion (actions too).
- App `WorkspaceListItemSummary`: the tag gets the same zero-height box (with `type-title-item`, so it centres on the
  title line).
- v3 sio: exception `supporting--row-value` = 16/20 (the control values), so a value shares the title's line height.
- Result: 16/16 top and bottom; value, tag and chevron centres within 1px of the title line.
- Kit `AssetDataListItemStructure`: fiat value `type-caption` (as the transaction date) and `gap-y-tight--2-4` (as the
  transaction text column).

## Member card, footer note, toggles (17.12.2026)

- Kit `MemberDataListItemStructure`: avatar → name 8 (dropped `mb-tight`), name → facts 16 (`mt-related--fixed-8` on
  top of the item's 8 gap), facts `gap-y-tight--2-4` and `type-caption` (number in primary, label in secondary).
  Before every gap was about 12, so the card read as one block. Measured: 8 / 17 / 7 (glyph boxes).
- App `FooterInfo` (the note under an action button): `type-caption` instead of `body-compact--unstepped` (16/24), colour
  stays `text-surface-secondary` (gray.500 would pass 4.5:1 only narrowly for multi-line 14px text).
- Kit `Toggle`: `px-control-md` (12) on every width; the `md:px-control-lg` (16) is gone, so an option reads lighter
  than the action under it and a row of five gains 40px.
- The note under a call to action is `FooterInfo` everywhere (8 places: EFP card, the four Octav cards — workspace Safe
  aside, DAO info aside, all-assets stats, finance details — the Aragon profile note in the user dialog, and the
  uninstall notes of process and policy details), so all take `type-caption` centred. Not changed: the delegation
  disclaimer (it sits under a divider, not under a button).
- Kit `InputContainer`: help text `type-caption` (was `type-body-compact`, 16/24 under a 16/20 label), the same as the
  notes under call-to-action buttons. Applies to every form field.
- Kit `EmptyState` (stacked, object illustration): a 24px spacer (`h-6`, aria-hidden) at the bottom. The illustrations
  carry about 23px of air above the drawing in their SVG, so with symmetric padding the content read low. Measured:
  visible 40 at the top, 41 at the bottom (was 40 / 16).

## Headers on one baseline (17.12.2026)

- App `PageMain` header (and its action group) and `PageMainSection` title row: `items-baseline` instead of
  `items-center`/stretch, so the title and the button labels share a baseline.
- Kit `Button`: a leading icon or spinner sits in a flex span with a hidden (`aria-hidden`) zero-width space, so the
  button's first baseline is its label's, not the icon's bottom edge (a "+ Proposal" button sat 2.5px off). The icon
  stays centred (measured 0px).
- The zero-width spaces added earlier (accordion chevron, workspace row tag) are now `aria-hidden` too, so they never
  enter an accessible name.
- Measured: page header 136.5 / 136.5; section headers "Latest proposals" and "Assets" 0px apart. Kit 1'569 and app
  6'327 tests green.

## Sidebar edge and motion tiers (17.12.2026, proposal in 14-motion-and-sidebar.md)

- App `navigationSidebar`: the arbitrary tinted shadow is gone; the border-r stays (option A: a column edge separates,
  it does not float).
- Kit `src/theme/utils/motion.css`: `--default-transition-duration: 120ms`, `--default-transition-timing-function:
  ease`, `--ease-out-quad`, utilities `transition-state` (colour, background, border, outline, shadow, decoration,
  fill, stroke; 120ms ease) and `transition-motion` (transform, translate, scale, rotate; 200ms ease-out-quad; none
  under reduced motion).
- State tier: kit button (+ icon), toggle, input container, data list item, filter, action item, checkbox and radio
  cards, wallet, link (`*:transition-state` on its text), app nav links (+ icon), sidebar and DAO/wizard selectors,
  support chat launcher, voting option toggle, permission graph nodes, footer eagle. Before: `transition-all`
  (150ms, every property) on the selectors, nothing on the nav links next to them.
- Motion tier: chevrons of the accordion and the three sidebar selectors, the switch thumb.
- Instant: dropdown/menu items and tabs keep no transition. Accordion header hover overlay 300ms → default 120ms.
- Left as they are: DAO marketing headers (Cryptex, XMAQUINA, Boundless), landing page, progress bar, collapsible and
  search input (they animate size), support chat panel width.
- Measured: nav link, selector, button and link text 120ms ease on the state properties; chevron 200ms ease-out-quad;
  sidebar shadow none. Kit 1'569 and app 6'327 tests green.
- Kit `AccordionItem` (transactions, actions): `shadow-raised` at rest and `hover:shadow-raised-strong` with the hover
  border, plus `transition-state`, exactly as a primary `DataListItem` (before: no shadow at rest, `shadow-raised` on
  hover and open, no transition). Disabled drops the shadow.
- Kit `DropdownContainer` and the address `ValuePopover`: `shadow-overlay` (was `shadow-raised` / `shadow-raised-strong`,
  the elevation of a card at rest), so every floating layer — dropdowns, popovers, tooltips, dialogs — shares one
  elevation. Not changed: the autocomplete menu (`shadow-primary-lg`, an accent glow joined to its open input) and the
  support chat panel (`shadow-neutral-lg`); both have no role yet.

## Stat values, page rhythm, sidebar inset (17.12.2026)

- App `StatCard`: a string value that starts with a number and continues with words ("2 months ago", "1.2K DEUS")
  renders the number at the stat size and the rest as the suffix, as `proposalListStats` already did by hand; seven
  aside cards with a relative date follow without changes. Two tests now find the value by its heading name.
- App `PageMain` with a title: header → content `gap-section` (24), the sections under it in a
  `gap-section-wide--fixed-48` column (40), the rhythm of untitled pages (dashboard, proposal detail). Before, titled
  pages spaced their sections 24 apart.
- App settings page: Governance and Automation drop `inset={false}` and `gap-related`; title → content 16 like Account,
  the items 8 apart in their own column.
- App `UpdateDaoContracts`: the note under "Upgrade contracts" is a `FooterInfo` (the earlier sweep matched only
  `text-center` notes and `t()` calls inside them).
- Sio – Updated spacing: `inset-nav` x 12 → 16, so the sidebar has 16 on every side (`simple-sio.mjs` decided table).

## Resource links, address underline (17.12.2026)

- App: every `ResourceLink` list (10 places: DAO settings info and hierarchy, DAO info aside, proposal detail, claim
  dialog, five action details) spaces its pairs with `gap-group--fixed-12` (was `gap-related` 8, two places
  `gap-group`). Label → URL stays 4. Sio – Updated has no 12px gap step, so it resolves to 16 there; measured 4 / 16.
- App: "Not changeable" under the network (DAO hierarchy, Safe settings) is `type-caption text-surface-secondary`, like
  the one under the address (was 16/24 tertiary).
- Kit `ValuePopover` trigger: `decoration-2 underline-offset-4` (was auto ≈1px, offset 3), dotted at 40 %, full on
  hover: fewer, clearer dots.

## Dark v3 sio (17.12.2026, details in 15-dark-v3-sio.md)

- New preview theme `dark-v3-sio`: Dark v2 plus `modes/semantic.dark-v3-sio.tokens.json` (neutral navigation, gray.100
  primary text, translucent white borders, neutral tab underline) and `modes/shadows.dark-v3-sio.tokens.json` (black
  drops only), with the v3 sio radii. Registered in `semantic.config.json`, the app's `tokenPreviewUtils` and
  Storybook's `tokenPreviews.json`. Every role measured at WCAG AA on the gray.900 card.
- Kit `AlertCard`: message `type-title-item` (16/20, 500; was `type-title-group--alert` + `type-strong`, 20/26 bold in
  v3 sio), description `type-caption` (was `type-body-compact`), the two `gap-y-tight--2-4` apart; the description keeps
  its indent under the message. Measured 16/20 500, 14/20, 4px.
- Next v3 sio: `bg.body` and `bg.body-sidebar` gray.50 → gray.100, so white cards, sidebar and overlays stand off the
  page more. Scan (dashboard, proposals, transactions, members): nothing sits on the page in the page colour; only
  secondary buttons placed directly on the page (View all, More, the filter dropdowns) hover to gray.100, the page
  tone, and keep their border and stronger shadow as the hover cue.
- Next v3 sio: `bg.surface.hover` gray.100 → gray.50, so a secondary button on the gray.100 page stays visible on hover;
  `bg.surface.selected` stays gray.100, so in the sidebar hover is now one step lighter than the selected item
  (decided with sio, 17.12.2026).
- Dark v3 sio after an `emil-color` audit (APCA): surfaces one step lighter (body gray.900, cards gray.800, hover and
  selected `#333333`), secondary text gray.300, nav icon gray.400, accent and link text `#81a7ff`, accent icon
  `#6f99ff`, status tints at L 0.34. Table in 15-dark-v3-sio.md.
- Dark v3 sio: visible secondary accent button border (aragon.400, hover `#628cfe`, active `#81a7ff`); accent and brand
  tints `#243561`, accent icon on them `#81a7ff`.
- Kit `AddressPairItem`: `shadow-raised` + `transition-state`, hover border + `shadow-raised-strong` (was
  `hover:shadow-overlay`, a floating elevation on hover), as a primary data list item.
- App `WorkspaceAccountSelector`, "All accounts": the kit `AvatarStack` (two overlapping avatars plus a count, wider
  than one avatar, weak separation) is replaced by a cluster in the size of one avatar (32px in the trigger, 24px in
  the menu): first account 20px at the top left, the second 20px at the bottom right with a 2px ring in the trigger's
  surface colour (hover colour on hover), from three accounts on a "+N" count in that place. One test now expects "+3"
  for four accounts. Measured 32 × 32, slots at 0/0 and 12/12.
- Kit `AddressPairItem`: the `MemberAvatar` loses its own `group-hover:shadow-overlay group-active:shadow-none` (a
  leftover of the old design), so on hover only the item lifts. No other `group-hover:shadow-*` is left in kit or app.
- Kit `gradients.css`: `gradient-surface-primary-to-b/-to-t` are eased fades (12 larsenwork stops via `color-mix` in
  oklab) instead of a linear `from`/`to` (Emil: linear fades band). Biome re-sorted the six dialog files that use them.
- Next v3 sio: `gradient.surface.primary` white (was neutral-50, which drew a grey band at the top of the open accordion
  header on a white card). Dark v3 sio: `gradient.surface.primary/secondary` gray.800 (was the old page black, a dark
  band on the card), skeleton shimmer gray.700 over the #333 skeleton (was darker than it), `icon.surface.primary` and
  `-item` gray.200 (the transaction type icon on its #333 circle was gray.500, invisible).
  The "+N" count is a centred flex box inside its slot (it sat at the top left of the 20px circle).
- Kit `AddressPair`: the divider between From and To is `border-surface-default` like the item edges (was
  `border-surface-primary`, white 8 % on the dark card, nearly invisible).
- App `PermissionsListHeader`: sticky at `top-0` from `screen-lg` (beside the sidebar), `top-[83px]` below it (the top
  bar's measured height; was `top-[90px]`, a leftover of the old 90px top navigation). Background: kit
  `gradient-body-to-b` (page colour solid for 70 %, then the eased 12-stop fade; was the card colour, a band on the
  page), plus an `aria-hidden` layer with `backdrop-blur-sm` (8px) and Tailwind's `mask-b-from-60%`, so the rows show
  through and the blur ends softly (Emil: masks for fades, blur ≤ 20px). A custom `mask-image` utility in the kit was
  dropped: Biome's Baseline check rejects `mask-image` in CSS; Tailwind's mask utility passes.
- Kit `Tooltip`: `max-w-[min(20rem,var(--radix-tooltip-content-available-width))]` (was the whole available width, so a
  sentence ran across the page; 20rem ≈ 45 characters at 14px), `text-pretty wrap-break-word` instead of `break-all`
  (words stay whole, only overlong strings break), `px-inset-tight--fixed-8 py-inset-tight--fixed-6` (was 6 at the sides
  and no vertical padding). Next v3 sio: type role `tooltip` regular (was semibold). Measured 320px wide, 14/20 400,
  8px padding (the 6 resolves to 8 in Sio – Updated).
- Kit `ValuePopover` (address and hash popovers, built on the tooltip): `!max-w-[min(36rem,…available-width)]`, so the
  20rem tooltip cap does not cut the full address; `ValueBox` shows the value with `wrap-anywhere whitespace-normal`
  (one line where it fits, wraps on a narrow screen; was a hidden horizontal scroll). Measured: a 42-character address
  on one line, popover 546px.
- Kit `Tooltip` (and every popover built on it): `collisionPadding={16}` on Radix `Content`, so it never touches the
  window edge; its available-width variable then leaves 16px on both sides, so the address popover is the screen less
  32px on a phone (measured 343px at 375, 16 / 16). `ValueBox` buttons `gap-tight` (4px, was `gap-related--fixed-8`).
  Follow-up: `collisionPadding` 8 (a popover may reach past the main column, just not to the edge), `sideOffset` 4 when
  there is no arrow. New `Tooltip` prop `hasArrow` (default true); `ValuePopover` sets it false (the arrow sat on the
  border line, outside the shadow). `ValueBox`: the value `h-auto! self-center` (it was full height with its padding at
  the top, 1.5px high), the buttons `self-start` with a 7px top offset so they sit on the first line's centre when the
  value wraps (biome-ignore: derived from the button and line heights). Measured: line and button centres both 24px.

## Less rounded (17.12.2026, after Evan's review)

Evan found the v3 sio radii too round, so too playful. One step less, nested radii still derived (outer − gap):

| Role | Before | Now |
|---|---|---|
| `surface` | 16 | 12 |
| `control` | 12 | 8 |
| `control-sm`, `tooltip` | 8 | 6 (new primitive `radius.base`) |
| `nested-xs` / `-sm` / `-md` (gap 4 / 8 / 12) | 12 / 8 / 4 | 8 / 4 / 0 |

- Kit: `Tag` `rounded-control-sm` (was a pill), `Wallet` `rounded-control` at every width (was a pill below md),
  `RadioCard` drops its own `md:rounded-2xl`.
- App: support chat launcher and sidebar selector triggers `rounded-control`, autocomplete options
  `rounded-nested-sm`, the proposal detail code block `rounded-control`, the permissions graph (canvas, nodes, panels,
  skeleton) `rounded-surface`. Left on primitives: landing page, DAO marketing headers, debug tools.
- Still round on purpose: avatars, icon circles, radio, switch, spinner, progress (circles by nature).
- Measured (v3 sio): cards 12, buttons 8, tags and small controls 6, nav links 8.
- Second step, small things only (decided with sio): `control` 8 → 6 (`radius.base`), `control-sm` and `tooltip`
  6 → 4, so tags, small buttons and tooltips are 4. Surfaces stay 12, nested radii unchanged (8 / 4 / 0). A 24px tag
  with 4 is 17 % round, close to the card. Measured: cards 12, buttons and nav links 6, tags 4.
