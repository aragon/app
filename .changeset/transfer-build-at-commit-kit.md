---
"@aragon/gov-ui-kit": minor
---

`ProposalActions.Item` in watch mode shows the `value` and `data` of the action it is given, not the form's values for them, so an app can show an action derived for display. A send with no calldata and no value set yet is titled "Transfer" (new `proposalActionsItem.transfer` copy), not "Native transfer".
