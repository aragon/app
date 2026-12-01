---
"@aragon/gov-ui-kit": minor
---

Address names are found by address; the network only scopes them.

- A name of your workspace is found on every network: the one for the current network first, then the one for all networks, then one saved for another network (the lowest chain id when there are several). Accounts, other workspaces and ENS still match the current network or all networks only.
- A name taken from another network shows its network in the popover and the new `other-network` warning: "This name was saved for another network. The same address can be a different contract here."
- `same-name-as-yours` no longer fires when your name for the same address was saved for another network.

Copy texts: `addressOutput.otherNetwork` is added; `addressOutput.sameNameAsYours` now says "a different address".
