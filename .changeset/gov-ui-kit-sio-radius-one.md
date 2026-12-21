---
'@aragon/gov-ui-kit': patch
---

Sio radii: cards, data list items, dialogs and other surfaces and md/lg controls share one 8px radius (was 12px and 6px), and small controls are 6px (was 4px). Nested children, like dropdown items, are 4px and never square (was 8px, 4px and 0 by gap).
