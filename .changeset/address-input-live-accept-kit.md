---
'@aragon/gov-ui-kit': patch
---

`AddressInput` calls the latest `onAccept` it was given, not the one of its first render.
