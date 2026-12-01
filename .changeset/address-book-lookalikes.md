---
"@aragon/gov-ui-kit": minor
---

Address names and look-alike characters.

- A name that imitates an address with look-alike characters (the letter O for a zero, × for an x, and similar) is treated as an address: it cannot be saved, and a name from ENS or another source shows with a warning and is hidden where you sign.
- Two names that differ only by look-alike characters, such as "Wallet 3" and "Wallet з", count as the same name for the duplicate warnings. Both are still allowed.
- Number ranges such as "2024..2025" stay valid names. A name that looks like a shortened address gets its own error message.
- In the popover, the source line shows your workspace's name, and warning icons line up with their text.
