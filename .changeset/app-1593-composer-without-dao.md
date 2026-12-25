---
"@aragon/app": patch
---

Fix the crash when adding gauge or campaign actions that need a DAO to a Safe transaction or to a message for another chain. Allowed transfers, which crashed too, are no longer offered for another chain.
