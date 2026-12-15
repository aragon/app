---
'@aragon/app': minor
---

Adding actions starts from one "Add action" zone: it opens the action search, which also offers WalletConnect, file upload and, for a pasted address, "Transfer to this address", and it takes a dropped JSON file of actions. The actions steps end with More ("Download actions as JSON", "Remove all actions"), Simulate and a plain submit. Invalid fields stop Next, Publish and Simulate: the page scrolls to the first one and focuses it, and a just-added action shows no errors until it is changed.
