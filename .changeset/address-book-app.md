---
'@aragon/app': minor
---

Add the address book: names for addresses, saved per workspace and network.

- One store: the workspace's names (aliases) hold every name, with an optional description, avatar (`ipfs://` only) and links (http and https only), all bounded. Accounts keep only their ID, type, address and network; a named account saves its name and details as the alias of its address on its network, and keeps it when removed. Workspace export version 3; earlier files no longer import, and names stored on accounts before are dropped. A provider feeds the kit, so every address in the app shows its name.
- Names show in accounts, workspace titles, navigation, member lists, the member page, vote lists and the permissions views. An unnamed address shows its ENS name (Aragon registry names without `.aragon.eth`), else its short address. The member page drops its separate ENS row: the address row shows the name, ENS included, only when the ENS name points back to the address.
- The address popover lists every name of the address, each with where it comes from: your workspace, other workspaces, DAOs and their plugins, ENS. The own name of a DAO, a plugin or an account reads "from OSx metadata" in the popover. ENS is looked up when nothing else names the address, or when the popover opens.
- Every address popover has a pencil: "Rename" for your name, else "Name this address". It opens the name dialog, which asks for the address (or an ENS name), the name and the network (All networks to start), and keeps what a saved name already has. A new name starts from the address's first name that is not yours, else its verified contract name.
- Adding Safes asks for no name: you name any address later from its popover.
- Workspace settings have an "Address book" section to add, edit and remove names, its rows like the account rows. The account selector shows its addresses as plain text.
- Every popover has a button to the block explorer page of the address on its network, after the full address.
- Workspace accounts, their options, tabs, to-dos and transactions take their names from the address book; only your own workspace's avatars and descriptions show. The lock-to-vote token shows through the address widget, its symbol as its name. The DAO and Safe dashboard titles show the account through the address widget, with its popover. Account lists tag an Aragon account "OSx".
- A row labelled as an address ("DAO address", "Plugin address", "Address" and the like) shows the short address with its link and popover, the names in the popover; an ENS row shows the ENS name itself.
- Workspace names are unique: two workspaces never share a name, compared ignoring case, spaces at the ends and look-alike characters, as the popover names the workspace a name comes from. Creating, renaming or importing a workspace to a name you have is refused (a rename only when the name changes, so an older duplicate still saves its other details); an empty workspace takes the first free name ("New workspace", "New workspace 2", …).
- Permission views name the "any address" sentinel by its part: "Anyone" as the party, "Any contract" as the target; the no-condition sentinel reads "No condition". Elsewhere a sentinel shows as its address, and the zero address and both sentinels can never be saved as names.
