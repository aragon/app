---
"@aragon/gov-ui-kit": minor
---

`AddressOutput` and the widgets that render it read names from the `AddressResolutionProvider`: label in `<bdi>`, workspace chip, warnings, hover popover with the full address, edit button beside copy, `chainId` and `text` props, and `AddressDisplayBoundary` for decision surfaces. The `label` prop of `AddressOutput` and the `ensName` prop of `MemberAvatar` are an optional override for an entity's own name: leave them unset normally; an override wins and is shown as is.
