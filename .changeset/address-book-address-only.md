---
"@aragon/gov-ui-kit": minor
---

`AddressOutput`: new `addressOnly` prop, for an address shown beside an entity's own name. It shows the short address and never a name (no lookup, `label` ignored), with the dotted underline and a popover that holds only the full address and its copy button. Under `AddressDisplayBoundary` it shows the full address alone. `copy`, `popover` and `href` work as usual.

Cursor: the popover trigger no longer sets the help cursor; the browser default shows. It keeps the pointer when the address is a link (`href`), and `DataList.Item` gives it the pointer when the row is a link or a button.
