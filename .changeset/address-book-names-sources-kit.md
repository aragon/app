---
"@aragon/gov-ui-kit": major
---

Every name says where it comes from, and a name saved for another network no longer applies. `AddressOutput`'s `name` is now `{ label, source? }`: the popover words the source ("on ENS", "from OSx metadata", "from token metadata" and others), and a name without one shows no source. The other-network warning and `networkLabel` are removed. New: `addressUtils.isNativeToken`, `AddressWarningIcon`, `AddressInput`'s `showCompleteAddress`, and `DaoDataListItem.Structure`'s `addressPopover`. `useBlockExplorer` gives no link for chain id `0`.
