---
'@aragon/app': minor
---

Add the address book: names for addresses, saved per workspace and network.

- One store: the workspace's names (aliases) hold every name, with an optional description, avatar (`ipfs://` only) and links (http and https only), all bounded. Accounts keep only their ID, type, address and network; a named account saves its name and details as the alias of its address on its network, and keeps it when removed. Workspace export version 3; earlier files no longer import, and names stored on accounts before are dropped. A provider feeds the kit, so every address in the app shows its name.
- Names show in accounts, workspace titles, navigation, member lists, the member page, vote lists and the permissions views. An unnamed address shows its ENS name (Aragon registry names without `.aragon.eth`), else its short address. The member page drops its separate ENS row: the address row shows the name, ENS included, only when the ENS name points back to the address.
- The address popover lists every name of the address, each with where it comes from: your workspace, other workspaces, DAOs and their plugins, ENS. The name a DAO or plugin chose for itself is marked "(self-reported)", unless the DAO is an account of the workspace. ENS is looked up when nothing else names the address, or when the popover opens.
- A "Name this address" or "Rename" button in every address popover, opening the name dialog with your name filled in; with one workspace the name is saved there without asking. The dialog also keeps a description, an avatar and links, starts a new name from the address's first name that is not yours, and focuses the name. Adding a Safe to a workspace asks for its name, one Safe after another. The workspace admin settings have an address book section to add, edit and remove names, each shown with its avatar (else its address pattern) and, when saved for one network, that network's icon.
- Transaction, voting and signing dialogs show addresses as everywhere else, with the full address in the popover.
- Workspace accounts, their options, tabs, to-dos and transactions take their names from the address book; only your own workspace's avatars and descriptions show. The lock-to-vote token shows through the address widget, its symbol as its name.
- Permission views name the "any address" sentinel by its part: "Anyone" as the party, "Any contract" as the target; the no-condition sentinel reads "No condition". Elsewhere a sentinel shows as its address, and the zero address and both sentinels can never be saved as names.
