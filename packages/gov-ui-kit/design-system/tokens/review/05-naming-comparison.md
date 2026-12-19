# GovKit colour role naming compared with other design systems


> Every colour role with the primitive it resolves to, today and in "Next v3 sio": `12-colour-roles.md`.

Draft by sio, 16.12.2026. Input for the design token review (aragon/app#1647). Other systems were checked against their
primary sources on 16.12.2026 (links at the end); GovKit figures come from
`packages/gov-ui-kit/design-system/tokens/source/semantic.tokens.json`.

## 1. GovKit today

Grammar: `{property}.{family}.{variant}`, where the variant packs emphasis, state, inversion and component into one
hyphenated segment.

- **228 colour roles** (bg, border, text, icon, ring), plus 18 shadows and 11 gradient stops.
- **Variant vocabulary** across the 228 roles: `primary` 39, `hover` 39, `active` 37, `default` 33, `secondary` 31,
  `inverse` 14, `solid` 11, `subtle` 10, `disabled` 10, `input` 10, `transparent` 9, `control` 8, `tertiary` 6,
  `avatar` 6, and 29 further words.
- **62 roles (27 %) carry a component or context suffix**: `-tag`, `-tooltip`, `-avatar`, `-control`, `-input`,
  `-accordion`, `-card`, `-tab`, `-spinner`, `-title`, `-asset-transfer` …
- **29 roles are not used anywhere in this repository** (see `/debug/tokens`, filter "Unused only").

### The concrete problems

| # | Problem | Examples |
|---|---|---|
| P1 | **Two emphasis ladders in one family.** `primary/secondary/tertiary` and `subtle/default/solid` live side by side; a reader cannot tell which is stronger. | `bg.success.subtle`, `bg.success.secondary`, `bg.success.default`, `bg.success.solid` |
| P2 | **`default` means two things**: the rest state of an interactive pair, and a neutral base tone. | `text.surface.default` (rest of `hover`/`active`) vs `bg.surface.default` (a surface) |
| P3 | **State is glued into the variant, in any position.** No fixed slot, so states cannot be found or generated. | `text.link.secondary-hover-nav`, `text.accent.active-secondary-button`, `border.warning.hover-file-avatar` |
| P4 | **Component tokens mixed into the semantic layer** as suffixes instead of their own tier. | `icon.surface.default-asset-transfer`, `border.surface.disabled-toggle`, `bg.success.solid-tooltip` |
| P5 | **`surface` means "neutral" in text, icon and border**, but "a container" in bg. | `text.surface.primary` is body text, not text on a surface |
| P6 | **Inverse is sometimes a modifier, sometimes a state.** | `bg.surface.primary-inverse` (a tone) vs `bg.surface.hover-inverse` (a state on a dark surface) |
| P7 | **No foreground pairing in the name.** Nothing says which text goes on `bg.accent.solid`. | `text.accent.inverse`, `text.accent.inverse-brand` |
| P8 | **`accent` and `brand` overlap.** Both are the Aragon blue family. | `bg.accent.solid`, `bg.brand.solid`, `icon.brand.primary` |

## 2. How others name it

| System | Grammar | Emphasis | States | Fg pairing | Component tokens | Status words | Colour tokens |
|---|---|---|---|---|---|---|---|
| **Radix Themes** | `--{scale}-{step}` (1–12, `a` = alpha) | the step number; each step has a documented job | adjacent steps (3→4→5, 9→10) | step rule: 11/12 readable on 2; `--accent-contrast` | none | none, pick a hue | 24 per scale |
| **shadcn/ui** | `--{role}` + `--{role}-foreground` | roles, not levels (primary, secondary, muted, accent) | none; `accent` covers hover | `-foreground` | prefix family (`--sidebar-*`) | `destructive` | ~31 |
| **Material 3** | `[on-]{role}[-container\|-fixed]` | key colour → `-container`; surfaces `lowest…highest` | computed state layers, not tokens | `on-*` for every fill | separate tier (`md-comp-*`) | `error` | 49 |
| **GitHub Primer** | `{property}-{role}-{variant}` | `muted` / `emphasis` | only in component tokens (`-rest/-hover/-active`) | `onEmphasis`, `onInverse` | separate tier (`button-*`, `control-*`) | accent, success, attention, severe, danger, done | ~95 + component |
| **Atlassian** | `color.{property}.{role}.{emphasis}.{state}` | one ladder: subtlest → subtler → subtle → (base) → bold → bolder → boldest | last segment, `.hovered`, `.pressed` | `text.inverse` on bold | a few functional (`background.input`), no tier | danger, warning, success, information, discovery | 447 |
| **Shopify Polaris** | `color-{element}-{role}-{prominence}-{state}` | (base) / secondary / tertiary; surface vs fill as elements | last segment, `-hover/-active/-selected/-disabled` | `-on-bg-fill` | allowed, component **first** (`color-input-border-hover`) | critical, caution, warning, success, info | 225 |
| **IBM Carbon** | `$property[-variant][-state][-layer]` | text: primary/secondary/placeholder; border: subtle/strong; layers 01–03 = depth | separate tokens (`-hover`, `-selected-hover`) | `text-on-color` | separate tier, "only for its component" | `support-error/success/warning/info` | ~100+ |
| **Adobe Spectrum 2** | `{role}-{property}-{state}` | modifier on role (`neutral-subdued`) | mandatory slot, rest = `-default` | – | – | negative, positive, notice, informative | 174+ |
| **GovKit** | `{property}.{family}.{variant}` | two ladders mixed (P1) | glued, any position (P3) | none (P7) | suffixes in the semantic layer (P4) | success, warning, critical, info | 228 |

Base UI (the Radix team's newer library) is unstyled and ships no colour tokens; shadcn/ui is the styled layer on top.

## 3. What the good systems agree on

1. **Fixed segment order, broad to specific:** property → role → emphasis → state. State is always last.
2. **One emphasis axis per family.** Nobody mixes `primary/secondary` with `subtle/solid` (answers P1).
3. **The rest state is implicit**, or always spelled with one reserved word. Either way the word never doubles as a
   tone (answers P2).
4. **States come from a fixed, closed vocabulary** (hover, active/pressed, selected, disabled, focus) (answers P3).
5. **Foreground pairing is in the name:** `on-*`, `*-foreground`, `on-color`, `-on-bg-fill` (answers P7).
6. **Component tokens are a separate tier, named component-first**, and are not reused elsewhere (answers P4).
7. **Inverse is a role or modifier, never a state** (answers P6).

Where they disagree, a choice is needed rather than a correction: the status words (danger / critical / error), the
emphasis words (subtle/bold, muted/emphasis, secondary/tertiary), and whether states are tokens at all (M3, Radix
compute them).

## 4. A proposal for GovKit

Grammar, closest to Polaris and Atlassian, which have the same scale and the same token-per-state approach as GovKit:

```
{property}.{intent}[.{emphasis}][.{state}]          semantic tier
{component}.{property}[.{intent}][.{state}]         component tier, separate collection
```

- **property**: `bg`, `text`, `icon`, `border`, `ring` (unchanged).
- **intent**: omitted for the neutral tone, as Atlassian (`color.text`), Polaris (`color-text`) and Primer
  (`fgColor-default`) do: `text`, `text.subtle`, `border`, `icon`. This replaces `surface` in text, icon and border
  (P5) without reusing `neutral`, which is already the primitive grey ramp (`color.neutral.*`, classes
  `bg-neutral-50`, shadows `shadow-neutral-*`): a semantic `bg-neutral` next to a primitive `bg-neutral-50` would blur
  the two tiers and the primitive-colour lint rule. Other intents: `accent` (one blue family, `brand` folded in or
  kept for marketing-only uses, P8), `success`, `warning`, `critical`, `info`.
- **emphasis**, one ladder for every property: `subtle` < (base, omitted) < `strong`; plus `inverse` as a modifier.
  Neutral backgrounds keep `surface`, where the word is accurate, with an elevation ladder: `bg.surface.sunken`,
  `bg.surface` (page), `bg.surface.raised`.
- **state**, closed list, always last, rest omitted: `hover`, `active`, `selected`, `disabled`, `focus`.
- **pairing**: `text.on-accent`, `text.on-critical` … for content on a strong fill.

### Example mapping

| Today | Proposed | Why |
|---|---|---|
| `text.surface.primary` | `text` | P5, rest implicit |
| `text.surface.secondary` | `text.subtle` | one ladder |
| `text.surface.tertiary` | `text.subtler` (or drop) | one ladder |
| `bg.surface.primary` | `bg.surface` | ladder word dropped |
| `bg.surface.hover` | `bg.surface.hover` | state last |
| `bg.surface.primary-inverse` | `bg.surface.inverse` | P6 |
| `bg.success.subtle` / `secondary` / `solid` | `bg.success.subtle` / – / `bg.success.strong` | P1; `secondary` is unused today |
| `border.critical.hover-input` | `input.border.critical.hover` | P3, P4 → component tier |
| `bg.success.solid-tooltip` | `tooltip.bg.success` | P4 |
| `icon.surface.default-asset-transfer` | `assetTransfer.icon` | P4 |
| `text.link.secondary-hover-nav` | `nav.text.link.hover` | P3, P4 |
| `text.accent.inverse` | `text.on-accent` | P7 |

### Cost and order

- Every rename is a breaking change of the published `@aragon/gov-ui-kit` CSS API (`bg-surface-primary` classes and
  `--guk-*` variables). A migration can ship old names as deprecated aliases of the new ones for one major version.
- Cheapest first: delete the 29 unused roles, then move the 62 component-suffixed roles into a component tier, then
  rename the semantic tier.
- Unverified: whether external npm consumers use any of the unused roles.

## Sources

- Radix: radix-ui.com/colors/docs/palette-composition/understanding-the-scale, radix-ui.com/themes/docs/theme/color,
  base-ui.com/react/overview/quick-start
- shadcn/ui: ui.shadcn.com/docs/theming
- Material 3: github.com/material-components/material-web (docs/theming/color.md, tokens `_md-sys-color.scss`)
- Primer: primer.style/product/primitives/color/, github.com/primer/primitives
- Atlassian: atlassian.design/foundations/tokens/design-tokens, atlassian.design/components/tokens/all-tokens
- Polaris: github.com/Shopify/polaris (`polaris-tokens/src/themes/base/color.ts`)
- Carbon: carbondesignsystem.com/elements/color/tokens/
- Spectrum 2: spectrum.adobe.com/page/design-tokens/, github.com/adobe/spectrum-design-data
