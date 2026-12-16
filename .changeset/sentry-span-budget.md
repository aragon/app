---
'@aragon/app': patch
---

Send fewer spans to Sentry: requests without a user agent and HEAD requests are traced at 1%, still enough to count them, and the short lifecycle spans Next.js opens for every request are dropped.
