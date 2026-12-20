# Aragon Governance UI Kit — usage conventions

This design system is `@aragon/gov-ui-kit`, built from `packages/gov-ui-kit` in the
`aragon/app` repository (`packages/gov-ui-kit/design-system/SYNC.md` describes the sync).
Live examples of every component are in the kit's Storybook, https://uikit.aragon.org; this system carries no previews. Font: **Manrope** (bundled). How the Aragon
App composes these components (forms, wizards, dialogs, copy) is documented in the App, at
`apps/app/docs/projectDocs/formsAndWizards.md`.

## Source of truth

When sources disagree, trust them in this order: the component's `.d.ts` and the compiled
bundle, then its Storybook story, then its **Usage notes**, then this guide.
Kit source, stories and tests live under `packages/gov-ui-kit/src/core` and
`packages/gov-ui-kit/src/modules`.

## Where the detail lives

Before using a component, read its section in the selection guide, `selection-guide.md`
(heading `### <Name>`). It is generated from kit source:

- **Usage notes:** contracts the props table doesn't show, such as render conditions, controlled state, required parents and providers, and layout defaults. They come from the component's JSDoc, which also heads its kit Storybook docs page.
- **Use when**, **Instead**, **Key props** and **Composition:** which export fits an intent, what to use instead, and how compounds compose.
- **Allowed values** (end of the file): every enum and string-union value. A `.d.ts` prints `unknown` for a type too wide to inline (`IconType`, `IllustrationObjectType`, the `EmptyState` button configs); take the values from there instead of guessing.

The kit's Storybook MDX pages (`src/**/*.mdx`) cover the providers, modules setup, tokens
and formatters.

## Select and compose

- Prefer a kit primitive or compound component when its contract matches the interaction. Compound namespaces are aliases of their direct exports: compose `Dialog.Root/Header/Content/Footer`, `DataList.Root/Container/Filter/Pagination`, `Accordion.Container/Item/ItemHeader/ItemContent` and `Tabs.Root/List/Trigger/Content` rather than treating each member as a standalone alternative.
- Compound children can require their parent's context; follow the component's story.
- `modules` components that read chain data (`AddressInput`, `Wallet`, `MemberAvatar`) need `<GukModulesProvider>` for wagmi and query context. Components that only use module copy work without it. Check the component's story before choosing a provider stack.

## Accessibility

Preserve Radix labelling, focus order, keyboard interaction and visible focus rings. Don't
nest interactive controls: set `AddressOutput.hasInteractiveAncestor` inside clickable rows
or links so it renders passive. Kit copy lives in `src/core/assets/copy/coreCopy.ts` and
`src/modules/assets/copy/modulesCopy.ts`.

## Styling idiom

Component look comes from props, not classes: `variant` (Button
`primary|secondary|tertiary|ghost|success|warning|critical`; alerts
`info|success|warning|critical`), `size` (`sm|md|lg`) and state props (`disabled`,
`isLoading`). Selection state flows through group parents (`RadioGroup`/`ToggleGroup`
`defaultValue`), not a per-item `checked`.

For layout, use token-backed utilities. The stylesheet is the kit's compiled `build.css`,
which contains only utilities the kit's own source uses: a token existing does not mean its
utility does, and nothing compiles new Tailwind classes at design time. Present in this
build:

| Family | Utilities |
|---|---|
| Colour | Role classes `<family>-<group>-<role>`: families `bg`, `text`, `icon`, `border`; groups `surface`, `accent`, `brand`, `link`, `success`, `warning`, `critical`, `info`. For example `bg-surface-primary`, `text-surface-secondary`, `border-surface-default`, `icon-accent-primary`. Only the roles the kit uses are in `build.css`; check it before relying on one. Palette classes (`bg-neutral-0`) are not the idiom. |
| Radius | Role classes `rounded-<role>`: `rounded-surface` (cards, list items, dialogs, dropdowns), `rounded-control` and `rounded-control-sm` (buttons, inputs, toggles), `rounded-tooltip`, `rounded-round` (tags, avatars, pills), `rounded-nested-sm` (a child 8px inside a surface). Size classes (`rounded-xl`) are not the idiom. |
| Shadows | By the element's job: `shadow-raised` (a resting card or item), `shadow-raised-strong` (its hover, or a card a step higher), `shadow-overlay` (dropdowns, popovers, tooltips), `shadow-modal` (dialogs). A filled element takes its colour's variant, such as `shadow-raised-accent` or `shadow-overlay-critical`; check `build.css` for the one you need. No `shadow-sm`. |
| Type | `type-<role>` by the text's job: `type-title-page`, `type-title-section`, `type-title-group`, `type-title-item`, `type-body`, `type-supporting`, `type-caption`, `type-label`, `type-control`; add `type-strong`, `type-mono` or `type-numeric` on top. Headings via `Heading`. Not `text-sm`, `font-semibold` or `leading-*`: the kit's lint rejects them. |
| Spacing | Roles by job: padding `p-inset-surface`, `px-inset-item`, `px-inset-dialog`, `px-inset-tight`; gaps `gap-tight`, `gap-phrase`, `gap-related`, `gap-group`, `gap-group-stepped`; margins `mt-group`, `mb-group`; heights `h-control-sm/md/lg`. A role steps up on desktop by itself. Not `p-4` or `gap-3`: the kit's lint rejects them. Exceptions such as `gap-related--8-12` exist only where the kit uses them. |

Token custom properties are `--color-*`, `--radius-*` and `--guk-*`; like the classes, a
variable is in `build.css` only when the kit's source uses it. Icons: `<Icon icon={IconType.PLUS} />`; icons inherit `currentColor`.

## Example

```tsx
import { Button, Card, Heading, IconType, Progress, Tag } from '@aragon/gov-ui-kit';

const ProposalCard = () => (
    <Card className="flex w-full flex-col gap-group p-inset-surface">
        <div className="flex items-center justify-between gap-related">
            <Heading size="h3">Increase treasury allocation</Heading>
            <Tag label="Active" variant="info" />
        </div>
        <p className="type-supporting text-surface-secondary">Allocate 50,000 USDC to the grants program for Q3.</p>
        <Progress value={64} variant="primary" />
        <div className="flex gap-related">
            <Button variant="primary" size="md">Vote now</Button>
            <Button variant="tertiary" size="md" iconRight={IconType.LINK_EXTERNAL}>View details</Button>
        </div>
    </Card>
);
```
