---
'@aragon/app': minor
---

Adding actions starts from one place: a dashed "Add action" zone (a slim row once there are actions) that opens the action search and takes a dropped JSON file of actions. WalletConnect and "Upload actions from a JSON file" are entries of the search. The search opens with an item active, makes the first match active after a search, and stays open after adding an action, its search cleared. The footer of the create proposal, execute actions and Safe transaction steps holds a More menu ("Download actions as JSON", "Remove all actions"), a Simulate button ("Simulate actions", or "Simulate transaction" for a Safe) and the step's own button, a plain submit: the "Simulate actions" / "Skip simulation" menu is gone. In the nested actions dialog, which has no such footer, the More menu stays beside the row. Picking permissions when creating a process keeps a plain "Add action" button, with no upload.
