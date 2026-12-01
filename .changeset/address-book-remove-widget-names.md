---
"@aragon/gov-ui-kit": major
---

These widgets name their addresses through the `AddressResolutionProvider` only:

- `ICompositeAddress` no longer has `name`, so `VoteDataListItem` voters, `AssetTransfer` participants and `ProposalDataListItem` publishers take an address (and avatar or link) only.
- `MemberDataListItem` no longer takes `ensName`.
- `ProposalDataListItem` marks the connected publisher with a "You" tag instead of replacing its name.
- `Wallet` keeps an optional `name` on its own `user` prop.
- `AddressOutput`: the `reveal` prop is renamed `popover`. Replace `reveal={false}` with `popover={false}`.
