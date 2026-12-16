---
'@aragon/gov-ui-kit': minor
---

`AddressInput` opens a list to pick an address from when an `AddressPickerProvider` gives one (recent addresses, saved names filtered as you type, the typed address or ENS name, "Add address"), and shows a picked address as its name and full address with a × to clear it; `hidePicker` keeps a field plain. Every `AddressInput` turns off spell check, autocorrect and capitals and shows its copy button before its explorer link, and `Accordion.Item` shows its focus ring only for a keyboard focus on its header. New `useListbox`, `ListboxMenu`, `ListboxFooter` and `KeyHint` give a search field its list of options: keys, ARIA, positioning and key hints. `ListboxMenu` reports its placement each time it opens. With the list, the text being edited clears with the same × as a picked address, and a typed ENS name the field is left with (Enter or Tab) becomes its address, shown as picked.
