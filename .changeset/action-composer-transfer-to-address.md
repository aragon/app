---
'@aragon/app': minor
---

The action search offers "Transfer to this address" when an address is typed or pasted: it adds a transfer that starts with that recipient, which can still be changed. Autocomplete items take `isVisible(query)` in place of `alwaysVisible`.

While no token is picked, a click on the amount field ("Select the token to transfer") opens the token list.
