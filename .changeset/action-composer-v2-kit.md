---
'@aragon/gov-ui-kit': major
---

`ProposalActions.Item` titles a call from its calldata: a native send (no calldata) is "Native transfer", also when it sends zero (new copy `proposalActionsItem.nativeTransfer`), and a contract call's selector is the first 4 bytes of its calldata. `actionFunctionSelector` is removed. `AddressInput` calls its latest `onAccept`, `Card` takes a `ref`, and `AlertInline` and `AlertCard` mark their variant (`data-variant`).
