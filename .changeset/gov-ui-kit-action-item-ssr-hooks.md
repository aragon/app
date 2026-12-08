---
'@aragon/gov-ui-kit': patch
---

`ProposalActions.Item` no longer makes React warn "Do not call Hooks inside useEffect/useMemo" on every server render outside a form. It no longer watches the form itself: inside a form, pass the live `action` (its current `value` and `data`), as `useWatch` on the actions field gives. `readOnly` has no effect and is deprecated.
