---
"@aragon/gov-ui-kit": major
---

`ProposalActions.Item`: the header describes the call itself. A native send (no calldata) is titled "Native transfer", with no function, selector or contract (new copy `proposalActionsItem.nativeTransfer`), also when it sends zero; a contract call's selector is the first 4 bytes of its calldata. `actionFunctionSelector` is removed.
