---
"@aragon/gov-ui-kit": minor
---

`TransactionDetailSummary` accepts `isLoadingActions`, which shows that the actions are loading until `totalActions` is known. `totalActions` is now optional: without it, its row is omitted.
