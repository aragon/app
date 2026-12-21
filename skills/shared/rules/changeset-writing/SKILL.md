---
name: changeset-writing
description: Keeps a changeset's text to a short changelog entry about what changed for the person reading it. Fires when a `.changeset/*.md` file is written or edited.
globs: .changeset/*.md
kind: rule
---

# changeset-writing

The text of a changeset is copied as-is into the package's `CHANGELOG.md`, as one entry under the PR link. The app's release notes are written from those entries, and developers using the kit read its changelog to see what changed in the API. Write the text for them, not for the reviewer of the PR. Which packages a changeset can name is covered in the root `AGENTS.md` (Releases).

## Canon

These entries are the right length and say the right things:

- App: "Make every Connect button open the wallet modal directly, without the Aragon connect-wallet dialog before it."
- App, fix: "Fix the crash on pages of a DAO whose metadata has no name, and show its short address where its name would be."
- App, team tool: "Add a role inspector to the debug panel that shows an element's color, text and spacing roles on hover and lets designers flag the role it should have."
- Kit: "`AddressInput` calls the latest `onAccept` it was given, not the one of its first render."
- Kit, major: "`ProposalActions.Item` no longer watches the form: inside a form, pass the live `action`, as `useWatch` on the actions field gives. `readOnly` is removed, so drop it where you pass it."

## What to write

- One to three sentences in one paragraph, around 30 words.
- **App:** start with a verb ("Add", "Fix", "Make", "Remove") and say what a user sees or can now do. If the change has little on screen, like analytics or performance, say what the app now does differently, such as what it records and where. Leave out how it's built: file names, storage formats, refactors and review history belong in the PR description.
- If the reason or who is affected isn't obvious from the change, add it: "based on user feedback", "for DAOs that upgraded from 1.3 to 1.4".
- **Kit:** start with the component or export in backticks and say what a developer using the package will notice. A `major` names each removed or changed export and what replaces it, in under 100 words. Small additions that ship with it can go at the end as "New: `x`, `y`."
- Use `patch` for a fix or a small improvement, `minor` for a feature, and `major` for a breaking kit change.
- End with a period and use US spelling.

## Non-obvious

- **One change per changeset.** Unrelated changes in one PR get one changeset each. A side effect of the same change stays in the same sentence.
- **No duplicates.** Before you add a changeset, check `.changeset/` for an unreleased one about the same change, because two similar changesets print as two entries. If CI still needs a new file (the kit's "Check GovKit changeset" doesn't count an edited one), describe only what this PR adds.
