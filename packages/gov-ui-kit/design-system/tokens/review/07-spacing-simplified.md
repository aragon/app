# A simpler spacing system for GovKit

Draft by sio, 16.12.2026. Builds on `06-type-spacing-naming.md`. GovKit values and usage were measured in this
repository on 16.12.2026 (app, docs, GovKit, assistant chat; tests, stories and generated CSS excluded; usage = number
of files). Values of other systems come from their token and component source files, checked on 16.12.2026
(section 7). Preview: spacing mode **"Simple sio"** in the debug panel.

## 1. What the current system really is

- **130 spacing names**: in the kit 20 roles, 7 control sizes and 54 exceptions (`spacing.tokens.json`); in the app 4
  roles, 1 size and 44 exceptions (`app.tokens.json`). 111 of them are gaps and insets, the rest control sizes.
- Plus **68 lint-ignored raw spacing classes** (54 in the app, 14 in GovKit).
- **13 distinct values** behind the kit roles alone: 0, 2, 4, 6, 8, 10, 12, 16, 20, 24, 28, 32, 40 px.
- **Three axes in one name.** `inset-surface-flat` packs a container type (`surface`), a responsive behaviour
  (`-flat` = fixed) and a size. `-wide`, `-stepped` and the `nav-*` copies add more.
- **Exceptions are a raw scale in disguise.** `gap-related--fixed-8` means "8px" (83 files).
- **Component tokens inside the semantic layer:** `control-*`, `tag`, `nav-*`.

## 2. What other systems do

- **Three tiers, kept apart:** a primitive scale (Atlassian `space.100`, Primer `base-size-8`), a small semantic layer,
  and component tokens (Primer `control-{size}-{prop}`, `overlay-padding-*`).
- **One axis per semantic name.** Atlassian's semantic spacing (experimental since @atlaskit/tokens 20.5.0) is two
  families with one step axis each: `space.gap.{xxs…xxl}` and `space.inset.{xxs…5xl}`. Primer: `stack-gap` and
  `stack-padding` × condensed/normal/spacious.
- **The escape is the scale.** A value with no semantic token takes a primitive step, not a new pseudo-token.
- **Only the page level responds to the screen width**, always by +8px: Primer `PageLayout` 16 → 24, Carbon grid
  margin 0 → 16 → 24, Polaris page padding 0 → 24. No system grows gaps, container padding or row padding inside
  content.

## 3. The model

Three families in the semantic layer. Family = *what* the space is, step = *how much*. Nothing else in the name.

| Family | Meaning | Steps | Grows at `md` |
|---|---|---|---|
| `space.gap` | between siblings (CSS `gap`, margins between elements) | `xs` 4 · `sm` 8 · `md` 16 · `lg` 24 | no |
| `space.inset` | from a container's edge to its content (CSS `padding`) | `xs` 4 · `sm` 8 · `md` 12 · `lg` 16 · `xl` 24 | no |
| `space.layout` | page level | `margin` 16 → 24 · `region` 40 → 48 | yes, +8 |

**11 semantic spacing tokens** instead of 130 spacing names. **Every step has one value and applies on any axis**:
`p-inset-lg` on all sides, `px-inset-lg py-inset-md` for a row (16 × 12), `gap-x-…` and `gap-y-…` for one direction.
The paddings and gaps of controls are spaces like any other and map to these steps (`control-md` padding x →
`inset-md`, icon–label gap → `gap-xs`); only control heights (32 / 40 / 48) are a size, not a space, and stay as
`h-control-sm|md|lg`.

### Usage guidance (lives in the docs, not in the name)

| Token | Use for | Benchmark |
|---|---|---|
| `gap-xs` 4 | parts of one element: icon and label, value and unit, label and input | label → input is 4 in Primer, Polaris, Atlassian |
| `gap-sm` 8 | items that belong together: fields of a form row, meta lines of a list item | Atlassian `space.gap.medium` = 8, "related elements" |
| `gap-md` 16 | peers inside one block: list items, form fields, card grids | Primer `stack-gap-normal` 16, Polaris card gap 16 |
| `gap-lg` 24 | sections inside a page, dialog or aside | Primer `stack-gap-spacious` 24, Atlassian form section 24 |
| `inset-xs` 4 | vertical padding of badges and tags (`py-inset-xs`), label padding in a button | Polaris Badge 8 × 2–4, Radix Badge 6 × 2 |
| `inset-sm` 8 | horizontal padding of badges, tags, small buttons (`px-inset-sm`) | Polaris Badge 8, Primer button sm 8 |
| `inset-md` 12 | vertical padding of rows and large controls, horizontal padding of md buttons | M3 list 10–12, Polaris ResourceItem 12 |
| `inset-lg` 16 | horizontal padding of rows (`px-inset-lg py-inset-md` = 16 × 12); cards, panels, popovers (`p-inset-lg`) | M3 list 16, Carbon table 16, Polaris Card 16 |
| `inset-xl` 24 | dialogs, sheets, large panels | Atlassian modal 24, M3 dialog 24, Radix dialog 24 |
| `layout-margin` 16 → 24 | page margins | Primer `PageLayout`, M3 window margins, Carbon grid margin |
| `layout-region` 40 → 48 | between the top-level regions of a page | – |

### Decisions (with sio, 16.12.2026)

- Name by step, not by relation or container: container words (`item`, `surface`) drift into component names.
- `gap-sm` 8, not 12.
- Only `layout` grows; everything inside content is fixed.
- Two surface steps (16 cards, 24 dialogs) instead of one growing value.
- One value per step, on any axis (replaces the x × y pairs of the first draft): rows are `px-inset-lg py-inset-md`,
  badges `px-inset-sm py-inset-xs` (8 × 4 instead of 8 × 2; an `inset-2xs` = 2 if the preview shows it is needed).
- Control paddings and gaps map to the steps; only control heights stay a component size.
- Values that fit no step snap to the nearest one; whether 2px gaps need an `xxs` step is decided in the preview.

## 4. How the current names map

Every spacing name of the kit and the app maps to the steps, each dimension (x, y, gap) on its own (generator:
`packages/gov-ui-kit/design-system/tokens/review/scripts/simple-sio.mjs`):

- **Gap roles** map by decision: `gap-tight`, `gap-phrase`, `gap-nav-tight` → `gap-xs`; `gap-related`,
  `gap-nav-related` → `gap-sm`; `gap-group`, `gap-group-stepped`, `gap-nav-group` → `gap-md`; `gap-section`,
  `gap-section-stepped`, `gap-nav-section` → `gap-lg`; `gap-section-wide`, `gap-layout` → `layout-region`.
- **Inset roles** map per axis by decision: `inset-tight` → x `inset-sm`, y `inset-xs`; `inset-item`,
  `inset-item-flat`, `inset-nav-item`, `inset-nav-bar` → x `inset-lg`, y `inset-md`; `inset-surface`,
  `inset-surface-flat` → `inset-lg`; `inset-surface-wide` → `inset-xl`; `inset-page` → `layout-margin`;
  `inset-flush` stays 0.
- **Control sizes** (`control-sm|md|lg`, `tag`, `control-label`, `control-item`) and every **exception**: each
  dimension snaps to the nearest step by its base value; a tie keeps the role's step, or the larger step without
  one. A gap of 40px and more becomes `layout-region`. Control **heights** are left as they are.

Of 1'158 file usages of gap and inset names, **538 (46 %) keep every value** at both widths; 620 change at least one,
mostly because a growing value becomes fixed.

Open points found while mapping:

- `inset-page` y is 24 → 40 today (top padding of a page); mapped to `layout-margin` 16 → 24, which is noticeably
  less. Possibly a third layout token (`layout-top`?) or `layout-region`.
- `inset-surface-wide` (57 files) is mapped to `inset-xl` 24; some of those places are cards, not dialogs, and would
  be `inset-lg` after the rename.
- 2px gaps (`gap-tight--fixed-2`, `--2-4`, about 30 files) become 4.

## 5. What changes visually (largest)

| Today | Files | Today's value | Step | Change |
|---|---|---|---|---|
| `gap-related` | 146 | 12 | `gap-sm` 8 | 4px tighter |
| `inset-item` | 33 | 16→24 × 12→20 | `inset-lg` × `inset-md` (16 × 12) | 8px tighter on desktop |
| `inset-surface` | 44 | 16 → 24 | `inset-lg` 16 | 8px tighter on desktop |
| `gap-group-stepped` | 26 | 16 → 24 | `gap-md` 16 | 8px tighter on desktop |
| `inset-tight` | 9 | 2 × 2 | `inset-sm` × `inset-xs` (8 × 4) | 6px wider, 2px taller |
| `gap-section-wide` | 19 | 40 | `layout-region` 40 → 48 | 8px looser on desktop |

## 6. Next steps

1. Review the preview "Simple sio" screen by screen against "Today"; settle the open points.
2. Rename in the kit and the app; old classes stay as deprecated aliases for one major version of
   `@aragon/gov-ui-kit` (a breaking change of its published CSS API).
3. Move control sizes to a component tier; drop the exceptions; keep the lint rule with the primitive scale as the
   documented escape.

## 7. Sources (checked 16.12.2026)

- Atlassian: atlassian-frontend-mirror `tokens/src/artifacts/tokens-raw/atlassian-spacing.tsx` (`space.gap.*`,
  `space.inset.*`), `form/src/field.tsx`, `form/src/form-section.tsx`, `modal-dialog/src/modal-body.tsx`,
  `@atlaskit/menu` `menu-item-primitive`
- Primer: primer/primitives `src/tokens/functional/size/size.json5`; primer/react `Stack.module.css`,
  `FormControl.module.css`, `PageLayout.module.css`, `Dialog.module.css`, `Label.module.css`, `ActionList.module.css`
- Polaris: Shopify/polaris (archived as polaris-react-archive) `polaris-tokens/src/themes/base/space.ts`, `Card.tsx`
  (16 at every width; its JSDoc claims more), `FormLayout.tsx`, `Labelled.module.css`, `Page.module.css`,
  `Badge.module.css`, `ResourceItem.tsx`, `Navigation.module.css`
- Carbon: carbon `packages/grid/scss/_config.scss`, `_data-table.scss`, `_side-nav.scss`, `tag/_tag.scss`
- Material 3: material-web `dialog/internal/_dialog.scss`, `_md-comp-list.scss`; window margins 16 → 24 unverified
- Radix Themes: radix-ui/themes `card.css`, `badge.css`, `table.css`, `_internal/base-dialog.css`, `tokens/space.css`

## 8. Proposal "Sio – Updated" (density after GitHub and Linear)

Preview: spacing mode **"Sio – Updated"** (`data-spacing="simple-sio-updated"`), generated by
`scripts/simple-sio.mjs … updated`. It is "Sio – Normal" plus the changes below. Measured on 16.12.2026 at 1440px:
GitHub logged in (pull request list, repository navigation) and the live app mock-up on linear.app (Linear's own
rendering; the real app needs a login). Discord was not measured: its web app needs a login.

| Context | Aragon today (Sio – Normal, 1440px) | GitHub | Linear | Sio – Updated |
|---|---|---|---|---|
| Navigation rows (sidebar) | 16 × 12, about 44px high | 8 × 6, 32px | 8 × 0, 28px | 16 × 12, unchanged (decided with sio) |
| Sidebar padding | 16 × 12 | 8 | – | unchanged |
| Content rows (data lists) | 16 × 16 (exceptions) | 8 top, two lines 67px | 8 × 0, 28–36px | **16 on every side (`inset-lg`)**: data list items are cards (decided with sio, 17.12.2026; was 16 × 12) |
| Cards, panels | 16 and 24 mixed | 16 | 12 | **16 everywhere (`inset-lg`)** |
| Page content padding | 40 (raw `lg:px-10`), top 24 | 24, top 8 | – | 16 → 24 (`layout-margin`; raw classes untouched, see below) |
| Between page regions | 48 | 24 | 24–32 | **32 → 40 (`layout-region`)** |
| Controls (button, input) | 32 / 40 / 48 | 28 / 32 / 40 (Primer) | 28 | 32 / 40 / 48, unchanged (decided with sio) |

Reasoning:

- **Navigation rows and control heights stay as they are** (decided with sio, 16.12.2026), even though GitHub and
  Linear are denser there (28–32px).
- **One value per context.** Today rows and surfaces have several paddings through exceptions (16, 20, 24, 32); the
  update makes every exception of a row or surface role take the role's step. That is the main source of the
  "uneven" feel.
- **Icon or avatar to text in a row: `gap-md` (16)**, in both Sio previews (decided with sio, 16.12.2026). Today it is
  `gap-related--12-16` (12 → 16); snapping would have made it `gap-sm` (8), which crowds the 32px icon.
- **A calmer page rhythm.** 48px between regions reads as separate pages on a 900px-high screen; 32 → 40 keeps the
  regions apart without breaking the scroll.

Limits of a preview:

- Raw Tailwind classes (`lg:px-10`, `gap-10`, `pb-20` in the page shell) are not tokens and keep their values; the
  page shell still uses 40px side padding at `lg`. They change only with the rename.
- Dialogs that use `inset-surface-wide` now get 16 like cards; dialogs should get `inset-xl` (24) in the rename.
