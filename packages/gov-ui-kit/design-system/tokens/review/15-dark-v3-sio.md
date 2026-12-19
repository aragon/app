# Dark v3 sio

Built 17.12.2026 by sio and Claude. Preview only: `data-theme="dark-v3-sio"` (debug panel "Colour theme", Storybook
toolbar).

## Base

Chain: `palette` → `shadows` → `shadows.dark-v3-sio` → `radius.next-v3-sio` → `semantic.dark` → `semantic.dark-v2` →
`semantic.dark-v3-sio`.

Dark v2 is the base, not an inversion of Next v3 sio: dark is not a mirror (raised surfaces get lighter, contrast is
asymmetric, accents need lighter and less saturated steps), and Dark v2 already tuned 264 + 52 roles for dark surfaces.
`semantic.dark-v3-sio` only carries the decisions of Next v3 sio, translated.

## Decisions translated

| Next v3 sio (light) | Dark v3 sio | On gray.900 card |
|---|---|---|
| Nav label gray.600, hover gray.800, pressed gray.900 | gray.400 (from Dark v2), hover gray.100, pressed gray.50 | 6.9 / 16.4 / 17.2 |
| Selected nav label gray.900 (neutral, not accent) | gray.50 (Dark v2 had the accent) | 17.2; 14.5 on the gray.800 selected bg |
| Selected and hover bg gray.100 | gray.800 for both | — |
| Nav icon gray.400, selected gray.700 | gray.500, selected gray.300 | 3.8 (icon ≥ 3) / 12.1 |
| Primary text gray.800 (not 900) | gray.100 (not 50) | 16.4 |
| Placeholder gray.500 | gray.400 | 6.9 |
| Borders: black 8 / 8 / 10 / 16 % | white 8 / 8 / 12 / 18 % | — |
| Tab underline gray.500 | gray.400 | 6.9 |
| Status icons one step lighter than their text | Dark v2 already does it (icons 400, text 300) | ≥ 9 |
| Radii (surface 16 …) | the same file | — |

Shadows (`shadows.dark-v3-sio`): the translucent white border draws the edge (Emil's "dark collapses to a ring"; a
second ring would double it, as in light), so shadows only drop in black: raised `0 1px 2px / 40 %`, raised-strong
`0 1px 3px / 50 %` + `0 4px 8px -4px / 30 %`, overlay `0 4px 8px -2px / 50 %` + `0 12px 24px -6px / 40 %`, modal
`0 12px 24px -8px / 60 %` + `0 32px 64px -16px / 60 %`. Coloured shadows take the same black drops (a coloured glow
on dark reads as a halo).

## Open

- Secondary, tertiary and placeholder text are all gray.400 in Dark v2 (6.9:1). The palette has no step between
  gray.400 (6.9:1) and gray.500 (3.8:1, under the 4.5 text minimum), so tertiary cannot step down without a new
  palette value (about `#8a8a8a`, 5.3:1).
- Image outlines (white 10 % in dark, Emil) are not built in either theme yet.

## emil-color audit (17.12.2026), measured in the browser

Card today `#171717` (oklch L 0.205), proposed card `#262626` (L 0.269). APCA |Lc| targets: 75 body and 14–16px UI
text, 60 for 16px bold labels, 30 non-text.

| Role | Value (oklch) | Today on card | Lifted card | Verdict |
|---|---|---|---|---|
| body / card / hover | L 0.145 / 0.205 / 0.269 | — | 0.205 / 0.269 / 0.371 (gray.700) | lift is right; gray.700 hover jumps 0.10 L, use L ≈ 0.32 (`#333333`) |
| text primary gray.100 | 0.970 0 | 16.4:1, Lc 100 | 13.9:1, Lc 98 | ✓ |
| text secondary gray.400 | 0.709 0 | 6.9:1, **Lc 50** | 5.9:1, **Lc 48** | WCAG ✓, APCA ✗ for 14–16px text → gray.300 (Lc 77) |
| tertiary, placeholder gray.400 | 0.709 0 | Lc 50 | Lc 48 | keep: one step under secondary gives the missing hierarchy |
| link, accent text `#628cfe` | 0.665 0.175 266 | 5.7:1, Lc 43 | 4.8:1, Lc 41 | under Emil's ~6:1 for brand text on dark → oklch(0.74 0.14 266) `#81a7ff`, 6.4:1 |
| nav icon gray.500 | 0.556 0 | 3.8:1, **Lc 28** | 3.2:1, **Lc 26** | under APCA 30 → gray.400 (Lc 48) |
| accent icon `#3164fa` | 0.564 0.230 265 | 3.7:1, Lc 28 | 3.1:1, Lc 26 | → oklch(0.70 0.16 266) `#6f99ff`, 5.5:1 |
| status text (success, warning, critical, info) | L 0.81–0.87 | Lc 65–83 | Lc 63–81 | ✓ (critical 63 fine for labels) |
| subtle status tints | L 0.39–0.41 | +0.19 L over card | +0.12 | slabs: Emil wants ≈ +0.07 → L 0.34 on the hue: success `#164225`, warning `#572913`, critical `#5c2323`, info `#0a3f4a` (status text on them Lc 59–76) |
| borders white 12 % | composite L 0.32 | ΔL 0.115 | ΔL 0.10 | ✓ |
| accent button `#0037d2` + white label | 0.439 0.238 264 | label 8.5:1, Lc 92 | same | ✓ |

## Applied (17.12.2026)

All audit values are in `semantic.dark-v3-sio.tokens.json`:

- Surfaces one step up: body and body-sidebar gray.900; every surface role that was gray.900 → gray.800 (cards,
  default, disabled, ghost hover, accent default-inverse); every one that was gray.800 → `#333333` (L 0.32: hover,
  selected, secondary, active, skeleton, icon-button hover, hover lift). Tertiary stays gray.700.
- Secondary text gray.300 (Lc 77); tertiary and placeholder gray.400 (Lc 48), so the two levels differ again.
- Nav icon gray.400 (Lc 48). Accent icon `#6f99ff` (5.5:1). Accent, link and selected text `#81a7ff` (6.4:1), also the
  accent icon hovers.
- Status tints (subtle, hover, subtle-tag) at L 0.34: success `#164225`, warning `#572913`, critical `#5c2323`, info
  `#0a3f4a`.
- Measured on the `#262626` card: secondary 10.2:1 / Lc 77, on hover 8.5:1 / Lc 75; link 6.4:1; nav icon 5.9:1;
  success text on its tag 8.2:1 / Lc 76.
- The "Open" item about secondary and tertiary text sharing gray.400 is solved without a new palette value.
- Follow-up: secondary accent buttons got an invisible `#002985` border on dark → `border.accent.default` aragon.400
  (3.1:1 on the card), hover `#628cfe`, active `#81a7ff`. The accent and brand tints `#001f5c` (navy slab) → `#243561`
  (oklch L 0.34 on the brand hue); the accent icon on them `icon.accent.primary` `#81a7ff` (5.1:1).
- Follow-up 2: fades end in the gray.800 card (`gradient.surface.*`), the skeleton shimmer is gray.700, and the primary
  icon gray.200 (9:1 on its #333 circle).
