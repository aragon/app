---
"@aragon/app": patch
---

Add the "Next v3 sio" typography preview to the debug panel. The name and the network line of a workspace account row are 2 apart on mobile and 4 from md (`gap-y-tight--2-4`), like the transaction rows. Navigation links: the icon of the current page takes the new `icon-surface-selected` alias (today the same blue), other icons darken on hover (`icon-surface-hover`), and the link of the current page keeps its colour on hover. Single-column pages stop at 960px of content below the `lg` breakpoint; aside cards put 8px between their title and content; the workspace switcher subtitle and the gauge voting label take `type-caption`.
