---
"@aragon/gov-ui-kit": patch
---

`DataList.Filter` passes text typed into its server-rendered search input before hydration to `onSearchValueChange`, instead of dropping it.
