---
"@aragon/gov-ui-kit": patch
---

`hover:` classes apply whenever the pointer is over an element, even where the browser reports no hover. Sio surfaces and controls share one 8px radius. `Tooltip` fades in, `Toggle` shows its resting shadow, a selected `Dropdown.Item` keeps its colors on hover and shows keyboard focus with a ring, `AddressInput` rows hold still, `AddressInput`, `InputSearch` and `DataListFilter` clear with a circled ×, a picked `AddressInput` address with a name shows short after it (in full in its popover), and `ValueBox` shows its value in `type-body-sm`, so a hash fits its popover on one line. Input and search values read in `text-surface-primary`, gray only when disabled. An address entry can carry `fullLabel`, the full form of a shortened name, shown in the popover while `label` shows inline. `truncate` cuts text off sideways only, so the dotted underline of an address in a truncated line shows in full.
