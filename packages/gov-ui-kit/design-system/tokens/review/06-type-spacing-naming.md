# GovKit typography and spacing roles: naming and usage

Draft by sio, 16.12.2026. Companion to `05-naming-comparison.md` (colour). GovKit figures come from
`typography.tokens.json` and `spacing.tokens.json`; usage counts are the source files in this repository (app, docs,
GovKit, assistant chat; tests, stories and generated token CSS excluded) that use the role's class or variable. Other
systems were checked against their primary sources (docs and token source files) on 16.12.2026; see section 4.

## 1. Typography

Grammar: `type-{role}`, an exception `type-{role}--{context}`, modifiers `type-strong`, `type-mono`, `type-numeric`.

- **15 roles**, all used: `display`, `title-page`, `title-section`, `title-group`, `title-item`, `body`,
  `body-compact`, `supporting`, `caption`, `label`, `label-option`, `control`, `control-sm`, `stat`, `tooltip`.
- **38 exceptions**, more than twice the roles. 18 of them are used in exactly one file.
- Each role carries a base and an `md` step, so one class is responsive.

**What is good.** The title ladder (`page → section → group → item`) names the level in the page structure, not a
size. Every system checked uses a size scale instead: Material `headline-small` (5 roles × large/medium/small),
Primer `--text-title-*-large`, Atlassian `font.heading.xlarge`, Polaris `headingXl`, Carbon `heading-03`, Radix
`--font-size-1…9`, Braid `heading.level.1–4`. A designer picks by meaning, and the size can change without renaming.
Responsive type is also rare: only Carbon (expressive and fluid styles), Spectrum (desktop/mobile scale sets) and
Braid (mobile/tablet values) put it into the tokens; GovKit's base/`md` pair per role is in good company.

**What is not.**

| # | Problem | Examples |
|---|---|---|
| T1 | **Two axes in one list.** Hierarchy roles (`title-*`, `body`, `caption`) sit next to component roles (`control`, `tooltip`, `stat`, `label-option`). | `control-sm` is a size of a component, `title-item` a level |
| T2 | **Overlapping small text roles.** `body-compact`, `supporting`, `caption` and `label` are four roles for secondary small text; the names do not say how they differ. | `supporting--compact-meta` (20 files) vs `caption--compact-label` (4) |
| T3 | **Exceptions name components and contexts**, the same issue as the colour suffixes (P4 in 05). | `--markdown` (8 exceptions), `--radio`, `--card`, `--toggle`, `--voting-body`, `--picker-row` |
| T4 | **Exceptions that are really missing roles.** Heavily used ones are a role in practice. | `body--unstepped` (20 files), `supporting--compact-meta` (20), `body-compact--unstepped` (15), `body-compact--component-note` (13) |
| T5 | **`--unstepped` is engineering jargon** for "does not grow at `md`". A designer cannot read it. | `title-item--unstepped`, `body--unstepped` |

## 2. Spacing

Grammar: a property utility plus a role: `gap-{relation}`, `p[x|y]-inset-{context}`, `h-control-{size}`; an exception
`{role}--{min}-{max}` or `{role}--fixed-{px}`.

- **27 roles and sizes**: 7 insets (`inset-tight`, `-item`, `-item-flat`, `-surface`, `-surface-flat`,
  `-surface-wide`, `-flush`), 7 gaps (`gap-tight`, `-phrase`, `-related`, `-group`, `-group-stepped`, `-section`,
  `-section-wide`), 6 navigation roles (`inset-nav-*`, `gap-nav-*`), 7 control sizes (`control-sm/md/lg`, `tag`,
  `control-label`, `control-item`, `control-item-flat`).
- **One unused role:** `inset-flush` (only its exception `inset-flush--0-24` is used, once).
- **54 exceptions**, twice the roles. 15 are used in exactly one file.

**What is good.** Naming gaps by the relation between elements (`tight → phrase → related → group → section`)
follows the Gestalt proximity principle. No checked system does this: Atlassian (`space.100`), Carbon (`spacing-05`),
Radix (`--space-4`) and Every Layout (`--s1`) are purely numeric, Material has no spacing tokens. The semantic layers
that exist name density or a component instead: Primer `--stack-gap-condensed|normal|spacious` and
`--control-medium-paddingInline-normal`, Polaris four aliases (`space-card-padding`, `space-card-gap`,
`space-table-cell-padding`, `space-button-group-gap`), Spectrum `base-gap-small`, Braid one (`gutter`). Separating
insets from gaps and controls is sound and matches Primer.

**What is not.**

| # | Problem | Examples |
|---|---|---|
| S1 | **Exceptions put pixel values into the name**, which is what a role exists to avoid. When a value changes, the name lies. | `gap-related--8-12`, `gap-tight--fixed-8`, `inset-tight--4-2` |
| S2 | **Exceptions that are really missing roles.** A role that is fixed instead of responsive is used more than its role in places. | `gap-related--fixed-8` in 83 files (the role itself: 146), `inset-surface-flat--fixed-16` in 33, `gap-related--8-12` in 33 |
| S3 | **A second ladder for navigation.** `gap-nav-tight/related/group/section` repeats the main gap ladder with other values, so the relation words no longer mean one distance. | `gap-nav-related` vs `gap-related` |
| S4 | **Modifiers without a rule.** `-flat`, `-wide`, `-stepped` change different things in different roles. | `inset-item-flat` (less y), `inset-surface-wide` (more x), `gap-group-stepped` (grows at `md`) |
| S5 | **`--fixed-*` and `--min-max` mean the responsive behaviour**, the same concept as `--unstepped` in typography, with a third spelling. | `--fixed-8`, `--8-12`, `--unstepped` |

## 3. Recommendations

1. **Promote the heavy exceptions to roles** (T4, S2): an exception used in 10 or more files is a role. Candidates:
   `gap-related--fixed-8`, `inset-surface-flat--fixed-16`, `gap-related--8-12`, `gap-related--12-16`,
   `gap-group--12-16`, `body--unstepped`, `supporting--compact-meta`, `body-compact--unstepped`.
2. **Name exceptions by intent, not by value** (S1): `gap-related--dense` instead of `gap-related--fixed-8`. The value
   then lives only in the token file.
3. **One word for "does not grow at md"** across type and spacing (T5, S5), e.g. `--static`, instead of `--unstepped`,
   `--fixed-*` and `--min-max`.
4. **Split type roles into two groups** (T1): content hierarchy (`display`, `title-*`, `body`, `body-compact`,
   `caption`) and component text (`control`, `label`, `tooltip`, `stat`), each documented on its own.
5. **Merge or define the small text roles** (T2): write one sentence per role on when to use it; merge the ones that
   cannot be told apart.
6. **Fold the navigation ladder into the main one** (S3), or rename it so it does not reuse the relation words.
7. **Delete `inset-flush`**, or replace the role with its one exception.
8. Move the context exceptions (`--markdown`, `--radio`, `--voting-body` …) to a component tier, as proposed for
   colour in 05.

## 4. Sources (checked 16.12.2026)

- Material 3: github.com/material-components/material-web, `tokens/versions/latest/sass/_md-sys-typescale.scss` (no
  `md.sys` spacing tokens; layout guidance on m3.material.io could not be read)
- Primer: primer.style/product/primitives/size/, primer.style/product/primitives/typography/
- Atlassian: atlassian.design/foundations/spacing, atlassian.design/foundations/typography
- Polaris: github.com/Shopify/polaris, `polaris-tokens/src/themes/base/{space,font,text}.ts` (the docs site now
  redirects to shopify.dev, which no longer lists tokens)
- Carbon: github.com/carbon-design-system/carbon, `packages/type/src/{tokens,styles}.ts`,
  `packages/layout/tokens/layout.tokens.json`
- Radix Themes: github.com/radix-ui/themes, `src/styles/tokens/{space,typography}.css`
- Spectrum 2: github.com/adobe/spectrum-design-data, `packages/tokens/src/{layout,typography}.json`
- Braid: github.com/seek-oss/braid-design-system, `src/lib/themes/baseTokens/nvl.ts`
- Every Layout: every-layout.dev/rudiments/modular-scale/
