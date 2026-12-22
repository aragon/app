---
name: changeset-writing
description: Keeps a changeset's text to a short changelog entry about what changed for the person reading it. Fires when a `.changeset/*.md` file is written or edited.
globs: .changeset/*.md
kind: rule
---

# changeset-writing

The text of a changeset is copied as-is into the package's `CHANGELOG.md`, as one entry under the PR link. The app's release notes are written from those entries, and developers using the kit read its changelog to see what changed in the API, so it is important that they are written in a standardized way that is easy to consume. Write the text for *them*.

Which packages a changeset can reference is covered in the root `AGENTS.md` (Releases).

## Examples

These entries are good examples of changesets that are the right length and worded appropriately:

- App - enhancement: "Make every Connect button open the wallet modal directly, without the Aragon connect-wallet dialog before it."
- App - fix: "Fix the crash on pages of DAOs lacking a name in their metadata. Show their short address where their name would otherwise be."
- App - tool: "Add a role inspector to the debug panel that shows an element's tokens on hover, including its color, text and spacing roles. It lets designers flag the role it should have."
- Kit - patch: "`AddressInput` calls the latest `onAccept` it was given, not the one of its first render."
- Kit - major: "`ProposalActions.Item` no longer watches the form: inside a form, pass the live `action`, as `useWatch` on the actions field gives. `readOnly` is removed, so drop it where you pass it."

## What to write

- One changeset per release scope (`.github/release-scopes.yml`) per PR. A PR that changes both the app and the kit needs one for each. A side effect of the same change stays in the same sentence.
- Changesets should contain one to three sentences in one line, around 10-40 words depending on scope, and at most 60 for a kit `major`.
- End with a period and use US spelling.
- Use `patch` for a fix or a small improvement, `minor` for a feature, and `major` for a breaking kit change.
- **App:** start with a verb ("Add", "Fix", "Make", "Remove") and say what a user sees or can now do. If the change has little on screen, like analytics or performance, say what the app now does differently, such as what it records and where. Leave out how it's built: file names, storage formats, refactors and review history belong in the PR description.
  - If the reason or who is affected isn't obvious from the change, add it: "based on user feedback", "for DAOs that upgraded from 1.3 to 1.4".
- **Kit:** start with the component or export in backticks and say what a developer using the package will notice. A `major` names each removed or changed export and what replaces it. Small additions that ship with it can go at the end as "New: `x`, `y`."
- Before you add a changeset, check `.changeset/` for an unreleased one about the same change, because two similar changesets print as two entries. If CI still needs a new file (the kit's "Check GovKit changeset" doesn't count an edited one), describe only what this PR adds.
- Don't edit a changeset that an open `Release …` PR has already consumed. The release branch deletes it, so the edit conflicts when that PR merges and can ship the entry twice.
