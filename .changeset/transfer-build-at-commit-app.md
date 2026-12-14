---
'@aragon/app': patch
---

Fix native-token transfers that could be encoded as a token transfer to the receiver: a transfer now holds the token, recipient and amount picked, and its call is built from them when the actions are published, executed, simulated or downloaded. A new transfer starts with the native token selected. Downloading and simulating actions check the actions first, and only them: an incomplete action is shown, a missing title doesn't block. An amount too large to send is refused. With conditional permissions, a permitted native-token send is a native transfer to its target.
