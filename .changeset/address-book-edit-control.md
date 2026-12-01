---
"@aragon/gov-ui-kit": minor
---

`AddressOutput`: naming an address happens in its popover.

- No edit button beside the address. The popover of an unnamed address says "(Unnamed address)", with a "Name this address" button when the provider sets `onEdit`. A named address has none. `copy` controls only the copy button.
- `reveal` is renamed `popover`. `popover={false}` turns off the popover and everything in it, for places where the name is given, such as `Wallet`, which now sets it.
- The popover has no divider: blocks are 12px apart, a warning 20px below the name. Its chips (another workspace, or a network other than the page's) take the look of the address field. The current workspace, the page's network and ENS are plain text.

Copy texts: `addressOutput.nameThisAddress` is now a plain string, and `addressOutput.unnamedAddress` is added.
