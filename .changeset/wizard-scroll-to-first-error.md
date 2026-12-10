---
'@aragon/app': patch
---

Form errors stop a wizard step: when Next, Publish, Simulate or Skip simulation finds invalid fields, the page scrolls to the first one, roughly centred, focuses it and goes no further, and the menu they sit in closes. Errors show at their fields, a list's own error at its list: the "Missing data" / "Invalid data" footer alerts are gone.
