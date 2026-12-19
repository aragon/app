# Surfaces: shadows, radii and borders — proposal

Draft by sio and Claude, 17.12.2026, after an `emil-surfaces` audit of the kit and the app. Nothing is built yet. Dark
mode ("Dark v3 sio") comes last; every proposal below names what it becomes there.

## 1. Shadows

### What there is

- **Primitives:** Tailwind v3's shadow scale, one copy per colour: `shadow.{neutral,primary,success,warning,critical,
  info}-{sm,default,md,lg,xl,2xl}` (36 tokens). One or two layers each, no ring, tinted with the colour itself
  (`#616e7c` today, `#525252` in Next; the accent ones blue, green, orange, red).
- **Semantic:** `shadow.{surface,accent,success,warning,critical,info}.{sm,default,md,2xl}`; used most:
  `shadow-surface-sm` 42×, `shadow-accent-default` 13×, `shadow-surface-md` 10×, `hover:shadow-surface-default` 10×.
- **Every raised element draws a border and a shadow** (cards, data list items, buttons, inputs, the dropdown): the
  border does the edge, the shadow a soft blur that mostly disappears.

### Why they look off

1. **Tinted shadows.** A grey-blue (today) or grey (Next) shadow and, worse, blue, green, orange and red glows on
   buttons, inputs and tooltips. Shadows are darkness; tinted ones read as dirt or a halo.
2. **One flat layer.** `0 1px 2px / 5%` is barely visible; `md` jumps to a single soft blob. No crisp contact layer, no
   ambient layer, so nothing looks lifted.
3. **Border + shadow fight.** The solid border is tuned for one background; the shadow underneath adds a fuzzy second
   edge.
4. **Steps by size, not by meaning.** `sm`/`default`/`md`/`2xl` say how big, not what is raised how far.

### Proposal: three elevations, neutral black, stacked

Semantic roles by what the surface is (primitives `shadow.elevation-*` hold the values, in black with alpha):

| Role | Use | Light |
|---|---|---|
| `shadow.raised` | cards, data list items, buttons, aside cards | `0 0 0 1px rgb(0 0 0 / 0.06), 0 1px 2px rgb(0 0 0 / 0.04), 0 2px 6px -2px rgb(0 0 0 / 0.06)` |
| `shadow.raised-hover` | their hover | `0 0 0 1px rgb(0 0 0 / 0.08), 0 1px 3px rgb(0 0 0 / 0.06), 0 4px 10px -4px rgb(0 0 0 / 0.08)` |
| `shadow.overlay` | dropdowns, popovers (the address popover), tooltips | `0 0 0 1px rgb(0 0 0 / 0.06), 0 4px 8px -2px rgb(0 0 0 / 0.08), 0 12px 24px -6px rgb(0 0 0 / 0.12)` |
| `shadow.modal` | dialogs, the mobile menu | `0 0 0 1px rgb(0 0 0 / 0.06), 0 12px 24px -8px rgb(0 0 0 / 0.12), 0 32px 64px -16px rgb(0 0 0 / 0.20)` |

- **Coloured shadows stay where the element is coloured** (decided with sio, 17.12.2026): accent, success, warning,
  critical and info buttons, and inputs and tooltips in a status state, keep a shadow in their own colour, but built
  like the neutral ones: `shadow.raised-{accent,success,warning,critical,info}` and `-hover`, the same three layers
  with the colour's darker shade (`palette.<colour>.700`) at the same low alphas, no wide glow. Neutral surfaces take
  the neutral stack. The 24 `{accent,…}.{sm,default,md,2xl}` roles shrink to these 10 (`raised` and `raised-hover`
  per colour); overlays and modals stay neutral.
- **Hover transitions only `box-shadow`** (`transition-shadow`, not `transition-all` as most kit buttons have now).
- **Dark v3 sio:** `raised` and `raised-hover` collapse to one white ring (`0 0 0 1px rgb(255 255 255 / 0.09)` and
  `/ 0.14`); `overlay` and `modal` keep a white ring (`/ 0.12`) plus a black drop (`0 16px 32px -8px rgb(0 0 0 /
  0.6)`), because an overlay must still separate from what is under it.

**Where it can live:** the values in the shadow mode of the preview (`modes/shadows.tokens.json` is part of the Next
chain; a `shadows.next-v3-sio` file for the sio themes), the four semantic roles in `semantic.tokens.json`. Classes in
components change from `shadow-surface-sm` etc. to `shadow-raised` etc. in the rename phase (`11-todo-for-evan.md`); in
the preview the old roles can point at the new values (`surface.sm` and `surface.default` → `raised`,
`surface.md` → `overlay`, `surface.2xl` → `modal`, the coloured ones → `raised`), so the look can be judged before any
class moves.

**Preview finding (17.12.2026):** with the borders still in the components, the ring next to the border reads as a
soft double edge ("schwammig"). The preview therefore ships the stacks without the ring (contact + ambient); the ring
replaces the border in the rename phase, not in addition to it.

## 2. Radii

### What there is

- **Primitives only:** `radius.md` 4, `lg` 8, `xl` 12, `2xl` 16, `3xl` 24, `full`. No semantic radius roles: components
  pick `rounded-xl` (65×), `rounded-full` (64×), `rounded` (32×), `rounded-lg` (21×) directly.
- **Measured nesting on the proposal page** (outer → inner, gap):

| Where | Outer | Inner | Gap | Derived inner (outer − gap) |
|---|---|---|---|---|
| Card → button inside | 12 | 12 | 16 | 0 (gap ≥ radius: the child looks too round) |
| Dropdown → its items | 12 | 12 | 8 | **4** |
| Input field → the input inside it | 12 | 12 | 1–2 | **10–11** (the inner corner pokes out) |
| Decoded action field → nested field box | 12 | 12 | 16 | 0 |
| Card → link | 12 | 4 | 17 | fine |

The repeated `rounded-xl` at every level is what feels wrong: the child copies the parent instead of deriving from it.

### Proposal: semantic radius roles, nested ones derived

| Role | Value | Use |
|---|---|---|
| `radius.surface` | 16 | cards, data list items, aside cards, dialogs, dropdowns, popovers |
| `radius.control` | 12 | buttons md/lg, inputs, toggles, selects |
| `radius.control-sm` | 8 | small buttons, small inputs, icon buttons sm |
| `radius.tooltip` | 8 | tooltips |
| `radius.pill` | full | tags, avatars, badges |
| `radius.nested-xs` | 12 (16 − 4) | a child inside a surface with an `inset-xs` (4) gap |
| `radius.nested-sm` | 8 (16 − 8) | a child inside a surface with an `inset-sm` (8) gap: dropdown items, menu rows |
| `radius.nested-md` | 4 (16 − 12) | a child inside a surface with an `inset-md` (12) gap |

- The nested roles pair with the spacing steps: **padding step in, matching radius out**. From an `inset-lg` (16) gap
  on, the rule stops (surfaces read as independent), so a button in a card simply keeps `radius.control`.
- **The input field:** the inner `<input>`/`<textarea>` takes `rounded-[inherit]` minus the border, or no radius with
  `overflow-hidden` on the field, so only one corner is drawn.
- **Dark v3 sio:** no change; radii are theme-independent.

**Where it can live:** new semantic radius tokens (a `radius` group in `semantic.tokens.json` with
`--guk-radius-*` and `rounded-surface`, `rounded-control`, `rounded-nested-sm` … utilities). In the preview alone only
the primitives can move (`radius.xl` 12 → 16 would turn every `rounded-xl` into a surface radius, controls included),
so radii need the kit change to be right; the dropdown and the input field are the two fixes worth doing first.

## 3. Borders as shadows

Yes, a 1px ring shadow (`0 0 0 1px …`) can replace a border, and it is better for depth: translucent black composites
with any background, and it sits in the shadow stack above. It is a large change, though:

- **Raised elements** (cards, data list items, buttons, dropdowns, popovers): their `border border-surface-*` classes
  (in about 60 components) go, the ring comes with `shadow.raised` / `overlay`. Belongs to the rename phase.
- **Separation borders stay borders:** dividers, table and list rules, the definition list lines.
- **Inputs keep a real border:** a visible field edge is an accessibility feature (WCAG 1.4.11, 3:1 for the boundary).

**A cheap step first, tokens only:** make the `border.surface.*` roles translucent black (e.g. `default`
`rgb(0 0 0 / 0.10)`, `hover` `/ 0.16`, `secondary` `/ 0.08`) in the sio colour theme. Borders then composite like a
ring shadow on white, grey and tinted surfaces alike, without touching a component; the shadow stack's ring stays at
`/ 0.06` so the two do not double up. In **Dark v3 sio** the same roles flip to white with alpha (`/ 0.10`, `/ 0.16`).

**Outcome (17.12.2026):** step 3 renamed the shadow roles and moved the app radii; the border-to-ring swap was
dropped, because the translucent `border.surface.*` roles already behave like a ring (details in `09-changes-for-evan.md`).
The elevation roles are `raised`, `raised-strong` (the "raised-hover" above), `overlay`, `modal`.

## 4. Order

1. Preview (JSON only): shadow values and the four roles, coloured shadows rebuilt as coloured stacks, translucent
   borders.
2. Kit: radius roles; dropdown items `nested-sm`; input field one corner; `transition-shadow`.
3. Rename phase: shadow classes to the new roles, borders of raised elements to the ring.
4. Dark v3 sio: shadows to rings (overlays keep a drop; coloured ones become a ring in their colour), borders white with alpha, image outlines white `/ 0.10`.
