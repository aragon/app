---
"@aragon/gov-ui-kit": patch
---

Add the "Next v3 sio" typography preview of the design token review (a Geist-like scale in Inter Variable: eight sizes, one line height per size) and the `body-sm` type role, the one small-text role the roles `body-compact`, `supporting`, `label-option` and `control-sm` become in the rename (today's `body-compact` values, not used yet). `Link` no longer sets a type role of its own (`type-supporting`): it takes the size of the text it sits in, so a link in body text or in a definition value is as large as the text around it. Add the `body-lg` type role (the lead paragraph under a page title; today's `body` values, not used yet). The URL line of a `Link` takes `type-caption`. The dotted underline of an address with a popover takes the colour of its text, soft at rest and full on hover and focus.
