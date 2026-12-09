---
"@aragon/gov-ui-kit": major
---

Address names come from the app, not from props. The new `AddressResolutionProvider` gives each address its names (and `AddressNetworkProvider` its network), and `AddressOutput` shows the first one. Its popover lists the other names with their sources, any warning about a name, the full address with its copy button, and optional edit and explorer buttons. A name that looks unsafe or imitates an address still shows, with a warning and its hidden characters written as codes.

New:

- `HashOutput` for a value that is not an address, and `ValueBox` for a full address or hash on one line.
- Hooks `useResolveAddress`, `useResolveAddresses`, `useResolveAddressText`, `useResolveAddressTexts`, `useFallbackName` and `useIsYourNameElsewhere`.
- Name helpers `addressEntryKey`, `checkLabel`, `normalizeName`, `revealUnsafeCharacters` and `validateName`.
- `AddressOutput` props `chainId`, `text` and `mode`.

Breaking changes:

- Wrap the app in `AddressResolutionProvider`: without it no names resolve.
- `AddressOutput`: `label` is renamed `name` and `reveal` is renamed `popover`. `copy` is removed, since the copy button is in the popover. It shows only addresses: use `HashOutput` for any other value.
- `ICompositeAddress` has no `name`, so `VoteDataListItem`, `AssetTransfer` and `ProposalDataListItem` take an address without a name. `MemberDataListItem` has no `ensName`.
- `DefinitionList.Item`: `link.isOnchainEntity` is removed. Pass `<AddressOutput address={…} href={…} />` as the child, or as `definition` in an `IDefinitionSetting`, and drop the `copyValue` beside it.
- `MemberAvatar`: any `avatarSrc`, an empty string included, turns off its ENS lookups.
- `SmartContractFunctionDataListItem.Structure` shows the function name with its selector, then the contract's verified name and its short address with the popover. Without a `chainId` it uses the network of the nearest `AddressNetworkProvider`.
