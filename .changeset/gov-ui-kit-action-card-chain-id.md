---
'@aragon/gov-ui-kit': patch
---

`SmartContractFunctionDataListItem.Structure` no longer passes `chainId` on to the DOM, where React warned about an unknown attribute.
