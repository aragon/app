---
"@aragon/gov-ui-kit": minor
---

A `label` override on `AddressOutput` and an `ensName` override on `MemberAvatar` now pass the checks of a saved name (safe to show, not looking like an address). One that passes still wins, with the warning a saved name would get; one that fails is ignored and the resolved name shows.
