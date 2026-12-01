---
"@aragon/gov-ui-kit": minor
---

Address names: safety rules under the lookup by address.

- Names saved for another network are looked up last: only when no tier has a name for this network or for all networks, ENS included (the resolver is asked first, and the address waits for it).
- Names compare without the emoji form selector (U+FE0F) for `same-name-as-yours`. With no network known, the name found shows with no `other-network` warning.
- On decision surfaces (`AddressDisplayBoundary`) each warning is a line of text with its icon on the warning colour, under the name; a name from another network reads "Saved for <network>. May be a different contract here."
- A name that looks like an address gets its own warning, `address-like-name`. It shows with the warning and is cut at its start, never its end, so a domain such as `.eth` stays whole. On decision surfaces it is not shown: line 1 reads "This address has an ENS name that looks like an address. It is not shown."
- `useResolveAddressText` gives the short address for a name from another network too. `getResolvedAddressText` is the same rule for a result of `useResolveAddress`, for code that builds its own text.
- Characters that are invisible by default (Hangul fillers, variation selectors, U+034F, U+180B to U+180D) fail the name checks and are written as codes; the emoji form selector after a pictograph and the joiner between two pictographs still pass.
- An address text that opens a popover has a subtle dotted underline.
- The popover names your own workspace by its name, with any hidden character written as its code; an empty name falls back to "Your workspace". An empty workspace or network name no longer fails the name checks.
- The full address in the popover is 12px on every screen; a narrow one scrolls it sideways.

Copy texts: `addressOutput.otherNetworkOnSigning`, `addressOutput.addressLikeName` and `addressOutput.addressLikeNameOnSigning` are added.
