---
"@aragon/gov-ui-kit": major
---

`ProposalActions.Item` no longer watches the form: inside a form, pass the live `action`, as `useWatch` on the actions field gives. `readOnly` is removed, so drop it where you pass it. The item no longer makes React warn "Do not call Hooks inside useEffect/useMemo" on server renders. `DaoAvatar` initials take the text size of the avatar, so two letters fit a small avatar.
