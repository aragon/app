---
"@aragon/gov-ui-kit": minor
---

The `AddressOutput` popover has a new look: the light card of the dropdown, 408px wide.

- A named address: the name in 18px semibold, with its network at the top right only when it is saved for one network. A muted source line below it: the workspace, "ENS", or another workspace's chip. Any warning comes next.
- Then a divider and the full address on one line, plain, in 12px monospace (11px under 380px of width), with a "Copy address" icon button.
- A raw address shows only the address and the copy button.

Copy texts: `addressOutput.copyAddress` is added. `nameFrom`, `savedForAllNetworks` and `savedForNetwork` are removed.
