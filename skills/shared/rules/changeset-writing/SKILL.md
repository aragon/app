---
name: changeset-writing
description: How to write the text of a changeset — one short entry on what changed for its reader, because it becomes the changelog line.
globs: .changeset/*.md
kind: rule
---

# changeset-writing

A changeset's text is copied as-is into the package's `CHANGELOG.md` and the release notes, under the PR link. Write it for the person reading that changelog, not for the reviewer of the PR. Which packages a changeset may name, and the bump levels, are covered by the root `AGENTS.md` (Releases) and the `gov-ui-kit-changes` rule; this rule is about the words.

## Canon

- `apps/app/CHANGELOG.md`, `packages/gov-ui-kit/CHANGELOG.md` — where the text ends up; the recent entries show the shape. Changeset files are deleted at release, so the changelogs are the lasting examples.

Entries that work:

- App: "The wallet modal closes once the wallet is connected, also when the connection did not come from the modal itself, such as the wallet reconnecting after a page load."
- App: "Every Connect button opens the wallet modal directly, without the Aragon connect-wallet dialog before it."
- Kit: "`AddressInput` calls the latest `onAccept` it was given, not the one of its first render."
- Kit, major: "`ProposalActions.Item` no longer watches the form: inside a form, pass the live `action`, as `useWatch` on the actions field gives. `readOnly` is removed, so drop it where you pass it."

## Shape

- **One to three sentences**, one paragraph. Most entries are about 30 words; past 100 words it has become a spec.
- **App:** what a user sees or can now do, in user terms. Either a sentence in the imperative ("Add Send and Receive buttons to the workspace Assets page …") or one in the present ("The wallet modal closes once …").
- **Kit:** lead with the component or export in backticks and say what a consumer of the package notices. A `major` names what was removed or changed and the one-line migration.
- **One change per changeset.** Unrelated fixes in one PR get one file each, so each reads as its own line.
- End with a period, and use US spelling.

## Non-obvious

- **No implementation, no review history.** File names, storage formats, internal refactors, "address review comments", px specs of a design pass and anything added and undone inside the same PR mean nothing in a changelog. They belong in the PR description.
- **No duplicates.** Before adding one, check `.changeset/` for an unreleased entry about the same change. Two near-identical changesets print twice in the changelog. When CI still needs a new file (the kit's "Check GovKit changeset" doesn't count an edited one), describe only what this PR adds.
- **A tool only the team sees** (a debug-panel feature) gets a sentence that says what it is and who it's for, not a tour of its UI.
