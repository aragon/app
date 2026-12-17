# Sidebar edge and state motion — proposal

Draft by sio and Claude, 17.12.2026 (`emil-surfaces`, `emil-animate`). Nothing built yet.

## 1. Sidebar edge

Today: `border-r border-surface-secondary` (black 8 % in v3 sio) **plus** an arbitrary
`shadow-[8px_0_24px_-16px_rgba(50,63,75,0.18)]` — a blue-grey tinted, wide, soft shadow to the right
(`navigationSidebar`).

Why it looks off: the sidebar is a layout region on the same level as the page, not a raised object. The shadow says
"this floats", the border says "this is a column"; together they draw a hard line with a grey haze beside it. The tint
(`50,63,75`) is the old blue-grey the surface roles moved away from.

| Option | Look | Emil |
|---|---|---|
| **A: border only** (recommended) | `border-r border-surface-secondary`, no shadow | A separation line, not depth: keep the border, drop the shadow |
| B: like the cards | border + `shadow-raised` | Card shadows fall downward (y offset); on a vertical edge they show only at the bottom, so it needs a new x-offset token (`shadow-edge-end`) and still reads as floating |

The overlay version of the sidebar (mobile dialog) keeps `shadow-overlay`: there it does float.

## 2. State motion

Inventory (kit + app): `transition` (Tailwind default, 150 ms, `cubic-bezier(.4,0,.2,1)`) in 10 files, `transition-all`
in 11, `transition-colors` in 8, `transition-transform` in 5, `transition-opacity` in 3, and **none** on the
nav links, dropdown items, tabs, links, accordion items and radio. So a sidebar selector fades (150 ms, all
properties), the nav link next to it snaps, a menu item snaps, a button fades.

Proposal: three tiers, named by job, as theme tokens (`--default-transition-*` plus two utilities).

| Tier | Elements | Properties | Duration | Easing |
|---|---|---|---|---|
| **Instant** | dropdown and menu items, autocomplete options, tab selection, anything moved through with arrow keys | — | 0 | — |
| **State** | buttons, toggles, inputs, cards and list items, nav links, sidebar selectors, links, checkbox/radio/switch colours | `color, background-color, border-color, box-shadow, text-decoration-color` | 120 ms | `ease` |
| **Motion** | chevron rotation, switch thumb, button press | `transform` | 200 ms (press 150 ms) | `cubic-bezier(0.25, 0.46, 0.45, 0.94)` (ease-out-quad) |

- Never `transition-all` (it also animates height, padding and layout on hover).
- Menu items stay instant: they are walked with the keyboard tens of times a day; a fade trails one step behind.
- Button press: `active:scale-[0.97]` on the motion tier (felt, not seen). Optional, separate decision.
- Reduced motion: the state tier stays (colour aids comprehension); the motion tier drops to no transform.

Tokens (kit theme):

```css
@theme {
  --default-transition-duration: 120ms;
  --default-transition-timing-function: ease;
  --ease-out-quad: cubic-bezier(0.25, 0.46, 0.45, 0.94);
}
@utility transition-state { transition-property: color, background-color, border-color, box-shadow, text-decoration-color; transition-duration: 120ms; transition-timing-function: ease; }
@utility transition-motion { transition-property: transform; transition-duration: 200ms; transition-timing-function: var(--ease-out-quad); }
```

Work: about 25 kit and app files move to `transition-state` / `transition-motion`; the instant tier only loses
transitions where they exist today (none of the menu items have one).
