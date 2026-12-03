---
"@aragon/gov-ui-kit": major
---

Address names come from the app, not from props.

**Address resolution.** New `AddressResolutionProvider` and `AddressNetworkProvider`, the `useResolveAddress` and `useResolveAddressText` hooks, and the name helpers `addressEntryKey`, `checkLabel`, `getResolvedAddressText`, `normalizeName` and `validateName`. The provider says which names an address has; the kit shows them.

- An address has a list of names, best first: your workspace, its accounts, other workspaces, DAOs and their plugins, ENS, then your names saved for another network. `entries` holds a list per key, the resolver returns a list, and `useResolveAddress` returns `{ names, isLoading }`, the first name being the title. A name saved by the user is found by address on every network: the one for the current network first, then the one for all networks, then one saved for another network. Accounts, other workspaces, DAOs and ENS match the current network or all networks only. A name from another network shows its network and a warning.
- The resolver is asked only for an address with no name here, or when its full list is shown (`useResolveAddress(address, chainId, { full: true })`: the popover). An answer is kept for 10 minutes, then shows while it is asked again.
- Names are checked before they show: safe to show (invisible and look-alike characters fail; joined emoji pass), not starting with `0x`, not imitating an address or a shortened address, and not the same as another name for a different address. A failing name still shows, with a warning, and its unsafe characters written as codes (`‹U+200B›`). Names that differ only by look-alike characters count as the same name.

**`AddressOutput`.**
- Shows the name, else the short address, with a dotted underline that opens a hover popover. The popover is titled with the name, else the short address, with a pencil beside the title when the provider sets `onEdit` and the address has no good name of yours on this network or all networks ("Name this address", or "Rename" for a name of yours that fails the checks); then the name's source (your workspace, another workspace, known account, DAO, ENS), any warning, the other names of the address with their source, and the full address with its copy button. A name a DAO chose for itself (`isSelfReported`) shows `(self-reported)` after it, also in plain text (`getResolvedAddressText(resolved, selfReportedText)` takes the kit's copy for it), and its popover scope reads "Name set by the DAO".
- New `HashOutput` for a value that is not an address (a transaction hash, a permission id, a 32-byte value): its short form, with the popover of `AddressOutput` titled with it, holding the full value and its copy button, and an optional link. It is never looked up. Under `AddressDisplayBoundary` it shows the full value with its copy button. `AddressOutput` shows only addresses.
- `AddressDisplayBoundary` marks a decision surface: below it every address shows its full address with a copy button, and its name on the line below when there is one, with no popover. A link (`href`) links the full address, which wraps and is never cut. There a `label` never takes the place of a name: it shows muted and marked as an entity name, after the resolved name (`name · label`) or alone when there is none, and once when they match ignoring case.
- New props: `chainId`, `text` (plain text for lists and titles), `addressOnly` (the short address only, for an address shown beside an entity's own name; that name, passed as `label`, titles its popover), `popover` (renamed from `reveal`; `popover={false}` turns off the popover and everything in it).
- `label` is an optional override for an entity's own name (a token symbol, a contract name). It wins only if it passes the name checks. A dropped override logs a warning outside production.
- The `copy` prop is removed. There is no inline copy button: copy is in the popover only. Selecting a name and copying it adds its address.
- `DataList.Item` lets the popover open inside list rows. The popover trigger no longer sets the help cursor.

**Widgets name their addresses through the provider.** `ICompositeAddress` no longer has `name`, so `VoteDataListItem` voters, `AssetTransfer` participants and `ProposalDataListItem` publishers take an address (and avatar or link) only. `MemberDataListItem` no longer takes `ensName`. `ProposalDataListItem` marks the connected publisher with a "You" tag. `Wallet` names the connected address through the provider (or looks up ENS when there is none); its `user.name` still wins. `IWalletUser` is exported. `MemberAvatar` keeps `ensName` as an override.

**Copy texts.** Added under `addressOutput`: the warnings, the sources, `nameThisAddress`, `copyAddress` and the signing-surface lines.

**`SmartContractFunctionDataListItem.Structure`.** The function selector sits on the right of the header, the function name on the left. Below `md` the contract name sits above the address.

**`DefinitionList.Item` and `IDefinitionSetting`.** `link.isOnchainEntity` is removed: an address is shown with an `<AddressOutput />` child, so there is one way to show an address. `IDefinitionSetting.definition` takes any React node, so a settings row can hold an `<AddressOutput />`.

**Migration.** Remove `name` from composite addresses and `ensName` from `MemberDataListItem`, and wrap the app in `AddressResolutionProvider`. Replace `reveal={false}` with `popover={false}`, and remove `copy` from `AddressOutput`. Replace `link={{ href, isOnchainEntity: true }}` and a string child on `DefinitionList.Item` with `<AddressOutput address={…} href={…} />` as the child, an ENS name or symbol child becoming its `label`, and drop the `copyValue` beside it; in an `IDefinitionSetting`, set `definition` to that element instead.
