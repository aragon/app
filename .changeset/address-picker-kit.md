---
'@aragon/gov-ui-kit': minor
---

`AddressInput` opens a list of addresses to pick from when an `AddressPickerProvider` gives one: the recent addresses (each removable), groups of saved addresses filtered by name or address as you type, the typed address or ENS name, and an optional "Add address" action. A picked address, or a valid one the field is left with, is reported as recent. `hidePicker` keeps a field plain. Without a provider the field is unchanged.

Every `AddressInput`, with or without a list, no longer spell checks, autocorrects or capitalises what is typed, and shows its copy button before its explorer link, as `ValueBox` does. On a field with a list, a click on the label or help text no longer focuses the field or opens the list; a plain field keeps the usual label click.

An `Accordion.Item` shows its focus ring for a keyboard focus on its header only: a field inside the item no longer rings the item, only itself. The `WithField` story of `Accordion.Container` shows it.

On a field with a list, an address the field is left with shows as picked, on one line: its name, the full address with its popover on hover (copy and explorer link), and a plain × that clears it. A click on the address, or anywhere else in the field, edits it.
