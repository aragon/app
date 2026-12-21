---
"@aragon/gov-ui-kit": patch
---

`hover:` classes in the kit's CSS apply whenever the pointer is over an element, also on devices whose browser reports no hover. A selected `Dropdown.Item` keeps its colors on hover. `Toggle` now shows its resting shadow, like `DataListItem`: a typo in its state prefix had kept it off. `Tooltip`, and the address popover built on it, fade in over 200ms while moving 4px away from their trigger, instead of appearing at once. The edit button in the `AddressOutput` popover is `tertiary`, like its copy and explorer buttons.
