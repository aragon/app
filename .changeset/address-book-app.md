---
'@aragon/app': minor
---

Add the address book: names for addresses, saved per workspace and network. Every address in the app shows its name, and its popover lists all its names with where each comes from (your workspace, other workspaces, DAOs and their plugins, ENS), the full address and a link to the block explorer. Name an address from the pencil in its popover, or manage names in the new "Address book" section of the workspace settings. Workspace accounts take their names from the address book, so adding a Safe asks for no name. Workspace names are now unique. Workspace exports move to version 3: earlier files no longer import, and names saved on accounts before are dropped.
