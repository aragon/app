---
'@aragon/app': minor
---

Add the address book: names for addresses, saved per workspace and network.

- Store, with workspace export version 2 and bounded imports. A provider feeds the kit, so every address in the app shows its name.
- Names show in accounts, workspace titles, navigation, member lists, the member page, vote lists and the permissions views. An unnamed address shows its ENS name (Aragon registry names without `.aragon.eth`), else its short address.
- A "Name this address" button in the address popover, and an address book section in the workspace admin settings, to add, edit and remove names.
- Transaction, voting and signing dialogs show each address with its name and its full address.
