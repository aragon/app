---
"@aragon/app": patch
---

Fix executing from a Safe body when your approval is the first one the Safe checks: your wallet now asks for a signature first, so the execution can't run twice or replace another transaction.
