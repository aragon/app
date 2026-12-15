---
'@aragon/app': minor
---

Adding actions starts from one "Add action" zone: it opens the action search, which also offers WalletConnect, file upload and, for a pasted address, "Transfer to this address", and it takes a dropped JSON file of actions. The actions steps end with More ("Download actions as JSON", "Remove all actions"), Simulate and a plain submit. Invalid fields stop Next, Publish and Simulate: the page scrolls to the first one and focuses it, or to its error message when the field has no element. A field shows its error once the user touched or changed it, or a submit ran since it appeared, so a just-added action shows none.
