---
"@aragon/gov-ui-kit": major
---

`AddressOutput`'s `name` is `{ label, source? }`, and the popover says where the name comes from ("on ENS", "from OSx metadata" and others). New: `addressUtils.isNativeToken`, `AddressWarningIcon`, `AddressInput`'s `showCompleteAddress`, `DaoDataListItem.Structure`'s `addressPopover`, and no `useBlockExplorer` link for chain id `0`. `AddressInput` fits its height to the text whenever the text changes, so a wrapped address grows the field.
