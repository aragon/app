---
'@aragon/app': patch
---

Fix native-token transfers that could be encoded as a token transfer to the recipient: a transfer holds the token, recipient and amount picked, and its call is built from them when the actions are published, executed, simulated or downloaded. An amount that is empty, too large or more precise than the token is refused, never sent rounded, and downloading and simulating check the actions first.
