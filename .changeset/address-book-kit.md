---
"@aragon/gov-ui-kit": major
---

Address names come from the app, not from props.

**Address resolution.** New `AddressResolutionProvider` and `AddressNetworkProvider`, the `useResolveAddress` and `useResolveAddressText` hooks and their list forms `useResolveAddresses` and `useResolveAddressTexts` (one subscription for many addresses, each on its own network; a text item can take the `name` the caller knows, read by the rule of `AddressOutput`), `useFallbackName` (a name such as a verified contract name, used only when nothing else names the address), and the name helpers `addressEntryKey`, `checkLabel`, `normalizeName`, `revealUnsafeCharacters` (a name with its hidden and look-alike characters written as codes, as the popover shows a failing name) and `validateName`. The provider says which names an address has; the kit shows them.

- An address has a list of names, best first: your workspace, other workspaces, DAOs and their plugins, ENS, then your names saved for another network. `entries` holds a list per key, the resolver returns a list, and `useResolveAddress` returns `{ names, isLoading }`, the first name being the title. A name saved by the user is found by address on every network: the one for the current network first, then the one for all networks, then one saved for another network. Other workspaces, DAOs and ENS match the current network or all networks only. A name from another network shows its network and a warning.
- The resolver is asked only for an address with no name here, or when its full list is shown (`useResolveAddress(address, chainId, { full: true })`: the popover). `{ localOnly: true }` never asks the resolver; it reads the app's names and any answer already held. An answer is kept for 10 minutes, then shows while it is asked again.
- Names are checked before they show: safe to show (invisible and look-alike characters fail; joined emoji pass), not starting with `0x`, not imitating an address or a shortened address, and not the same as another name for a different address. A failing name still shows, with a warning, and its unsafe characters written as codes (`‹U+200B›`). Names that differ only by look-alike characters count as the same name.

**`AddressOutput`.**
- Shows the name, else the short address, with a dotted underline that opens a hover popover.
- The popover header holds the avatar the provider draws (`renderAvatar`), the title and its source ("in" a workspace, "on ENS", "from OSx metadata" for the own name of a DAO, a plugin or an account, "Self-reported name" for a given `name`), any warning about the title, and, when the provider sets `onEdit` (and `canEdit` allows it), the pen ("Rename") or the plus ("Name this address"). An unnamed address is titled a muted "Unnamed address" when the pencil shows.
- Below a divider, as wide as the content: the other names of the address, each with its source, then the full address with its copy button and, when the provider sets `buildExplorerUrl`, its explorer button. The popover is as wide as the full address needs, so it shows without scrolling.
- A click inside the popover never reaches the click handlers around the address, although it is drawn in a portal.
- New `HashOutput` for a value that is not an address (a transaction hash, a permission id, a 32-byte value): its short form, with the popover of `AddressOutput` titled, muted, "Transaction" when its link points at the transaction of the value (`/tx/<value>`), else "Value" (`copy.hashOutput.transactionTitle` and `copy.hashOutput.title`), holding the full value and its copy button, and an optional link. It is never looked up. `AddressOutput` shows only addresses.
- New `ValueBox`: a full address or hash on one line in a grey box, with its copy button, then an optional button to its page, as the popover of `AddressOutput` and `HashOutput` ends with it. Use it to show a fixed address in full.
- New props: `chainId`, `text` (plain text for lists and titles), `mode` (`auto`, the default: the first name inline, else the short address; `address`: the short address inline, for an address shown beside an entity's own name; pass that name as `name` to title the popover), `popover` (renamed from `reveal`; `popover={false}` turns off the popover and everything in it).
- `showCompleteAddress` wraps the full address instead of cutting it.
- `label` is renamed `name`: the name the caller knows for the address (a token symbol, a contract name). It comes first unless the user has a saved name for the address on this network or all networks: then that name shows and `name` is listed in the popover. Otherwise it shows inline and titles the popover, with the resolved names listed under it. A name that reads like a resolved name, ignoring case, is that name, with its source and mark. It is used only if it passes the name checks, and gets the warnings of a resolved name, such as one equal to your name for another address; a dropped name logs a warning outside production.
- The `copy` prop is removed. There is no inline copy button: copy is in the popover only. Selecting a name and copying it adds its address.
- `DataList.Item` lets the popover open inside list rows. The popover trigger no longer sets the help cursor.

**Widgets name their addresses through the provider.** `ICompositeAddress` no longer has `name`, so `VoteDataListItem` voters, `AssetTransfer` participants and `ProposalDataListItem` publishers take an address (and avatar or link) only. `MemberDataListItem` no longer takes `ensName`. `ProposalDataListItem` marks the connected publisher with a "You" tag. `Wallet` names the connected address through the provider (or looks up ENS when there is none); its `user.name` still wins. `IWalletUser` is exported. `MemberAvatar` keeps `ensName` as an override; any `avatarSrc`, an empty string included, turns off its ENS lookups (an empty one shows the address identicon).

**Copy texts.** Added under `addressOutput`: the warnings, the sources, `nameThisAddress` and `copyAddress`.

**`SmartContractFunctionDataListItem.Structure`.** The function name, then its selector, dimmed. The contract shows as its verified name (else "Unverified contract", hidden characters written as codes), then its short address with its explorer link and popover. A verified name equal to one of your saved names for another address shows the same-name warning. Without a `chainId`, the explorer link and the names use the network of the nearest `AddressNetworkProvider`, else mainnet; `chainId` is not passed to the DOM.

**`DefinitionList.Item` and `IDefinitionSetting`.** `link.isOnchainEntity` is removed: an address is shown with an `<AddressOutput />` child, so there is one way to show an address. `IDefinitionSetting.definition` takes any React node, so a settings row can hold an `<AddressOutput />`.

**`ProposalActions.Item`.** It no longer watches the form: inside a form, pass the live `action`, as `useWatch` on the actions field gives. `readOnly` is removed. It no longer makes React warn "Do not call Hooks inside useEffect/useMemo" on server renders.

**`DaoAvatar`.** The initials take the text size of the avatar, so two letters fit a small avatar.

**`useIsYourNameElsewhere(name, address)`.** New hook: whether a name the address does not get from you, such as a contract's verified name, reads like one of your saved names for another address.

**Migration.** Remove `name` from composite addresses and `ensName` from `MemberDataListItem`, and wrap the app in `AddressResolutionProvider`. Replace `reveal={false}` with `popover={false}`, and remove `copy` from `AddressOutput`. Replace `link={{ href, isOnchainEntity: true }}` and a string child on `DefinitionList.Item` with `<AddressOutput address={…} href={…} />` as the child, an ENS name or symbol child becoming its `name`, and drop the `copyValue` beside it; in an `IDefinitionSetting`, set `definition` to that element instead. Remove `readOnly` from `ProposalActions.Item`.
