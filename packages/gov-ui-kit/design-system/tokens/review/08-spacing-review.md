# Spacing review of every page in "Sio – Updated"

Draft by sio, 16.12.2026. Measured in the local app with the spacing preview "Sio – Updated" at 1440 × 900, demo
workspace `aragon-demo` and the DAO Aragon X (Mainnet). Per page: the computed padding of every bordered surface and
every row role, every flex/grid gap of 24px and more inside `main`, and every raw spacing class (a Tailwind number
class with no token, which no preview can change).

Pages (20): workspace overview, proposals, transactions, assets, members, to-dos, workspace settings; explore; DAO
dashboard, proposals, proposal detail, members, assets, transactions, settings, settings › process, permissions;
create workspace, create DAO, create proposal. Dialog: Connect wallet (the kit's `Dialog`).

## 1. What is already homogeneous

- **Rows:** every data-list row on every page is 16 × 12 (`px-inset-lg py-inset-md`): proposals, transactions,
  assets, members, explore, DAO pages. Definition-list rows are 0 × 12 (no side padding, by design).
- **Cards and panels:** every padded surface is 16 (`inset-lg`).
- **Sections inside a page:** 24 (`gap-lg`) on every page.

## 2. What is not, and why

| # | Finding | Where | Cause | Fix |
|---|---|---|---|---|
| R1 | **Page shell is not tokenised.** Side padding 40 at `lg` (`lg:px-10`), bottom 80 (`pb-20`), gap between main column and aside 40–64 (`gap-10`, `md:gap-16`, `lg:gap-10`, `xl:gap-16`). The preview cannot touch these, so the page frame ignores `layout-margin` and `layout-region`. | every page | raw classes in `shared/components/page/pageMain`, `pageContent`, `container` | `px-layout-margin`, `pb-layout-region`, `gap-layout-region` in those three components |
| R2 | **Dialogs get 16, not 24.** The kit `Dialog` body uses `px-inset-surface` and `py-inset-surface-wide--24-32`, its footer `px-inset-surface`; both map to `inset-lg` (16). | every dialog | dialogs share the card role | `p-inset-xl` in the kit's `dialog` components |
| R3 | **Wizards use raw padding.** `p-4`, `pt-6`, `pb-10`, `md:pb-20` around the step forms; create DAO adds `gap-x-0.5 md:gap-x-4` (15×, in `radioCard`). | create workspace, create DAO, create proposal | raw classes | wizard layout → `layout-*`; `radioCard` → `gap-x-xs` |
| R4 | **Explore hero is raw.** `py-10`, `md:px-6`, `md:-mt-24 md:pt-24`. | explore | raw classes | `layout-*` tokens; the negative margin trick stays a documented exception |
| R5 | **Sidebar header uses `p-2`.** Workspace and account switchers at the top of the sidebar. | workspace pages | raw class | `p-inset-sm` |
| R6 | **One asymmetric row.** A row with 4 top / 12 bottom padding. | DAO permissions, settings › process | an exception with its own top value | `py-inset-md` |
| R7 | **Two region gaps.** Between the main column and the aside 40 (raw), between page regions 32 → 40 (`layout-region`) on the dashboards. | overview, DAO dashboard, settings › process | R1 | same fix as R1 |

## 3. In numbers

- Raw spacing classes per page: 6–17, create DAO 38. The same six classes of the page shell (R1) appear on nearly
  every page; the rest are wizards (R3), explore (R4) and the sidebar header (R5).
- No page shows a row or card padding other than 16 × 12 and 16, except R6.

## 4. Order of work

1. **R1 page shell** (3 files in `apps/app/src/shared/components`): largest effect, every page.
2. **R2 dialogs** (kit `dialog` components): needs a GovKit changeset.
3. **R3 wizards and R4 explore.**
4. **R5, R6** small fixes.

Not covered: pages behind a connected wallet (voting, proposal creation steps after the first, member and settings
edit dialogs), mobile widths, and third-party modals (wallet connectors).
