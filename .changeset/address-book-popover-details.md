---
"@aragon/gov-ui-kit": minor
---

`AddressOutput`: popover details.

- A name that fails the safety checks (`invalid-label`) now shows, with the warning icon first and each unsafe character written as its code (`‹U+200B›`), inline, in the popover and on decision surfaces. Its popover says "This name may not be safe. Check the address." with the button that renames it. `useResolveAddressText` still shows the address for such a name. A blank name counts as no name.
- The name checks, for saving and for showing, allow the zero-width joiner between two emoji (👩‍💻), so joined emoji pass.
- `text` mode keeps the popover on a raw address, so it can be named.
- The network in the popover is always plain text; a chip marks only another workspace. `AddressChip` takes the look of the popover chip: the address-field background, no border, no icon.
- `DataList.Item` lifts the hover trigger of an address above its overlay, so the popover opens inside list rows.
- A link (`href`) has no inline copy button by default; copy is in the popover. An explicit `copy` still shows one.
- A dropped override (`label`, `ensName`) logs a warning once per value outside production. `warnDroppedOverride` is exported for components that take an override.
- The props that `AddressDisplayBoundary` ignores say so.

Copy texts: `addressOutput.invalidLabel` is reworded; `addressOutput.nameNotShown` is removed.
