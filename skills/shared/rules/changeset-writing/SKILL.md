---
name: changeset-writing
description: Keeps a changeset's text to a short changelog entry about what changed for the person reading it. Fires when a `.changeset/*.md` file is written or edited.
globs: .changeset/*.md
kind: rule
---

# changeset-writing

The text of a changeset gets copied as-is into the package's `CHANGELOG.md`, as one entry under the PR link. The release notes are also written from those entries. So write it for the person reading the changelog, not for the person reviewing the PR. Which packages a changeset can name is covered in the root `AGENTS.md` (Releases) and in the `gov-ui-kit-changes` rule. This rule is only about the words.

## Canon

- `apps/app/CHANGELOG.md` and `packages/gov-ui-kit/CHANGELOG.md` are where the text ends up. Changeset files get deleted at release, so the changelogs are where the examples last.

Some entries that work well:

- App: "The wallet modal closes once the wallet is connected, also when the connection did not come from the modal itself, such as the wallet reconnecting after a page load."
- App: "Every Connect button opens the wallet modal directly, without the Aragon connect-wallet dialog before it."
- App, fix: "Fix the crash on pages of a DAO whose metadata has no name, and show its short address where its name would be and the default description where it has none."
- Kit: "`AddressInput` calls the latest `onAccept` it was given, not the one of its first render."
- Kit, major: "`ProposalActions.Item` no longer watches the form: inside a form, pass the live `action`, as `useWatch` on the actions field gives. `readOnly` is removed, so drop it where you pass it."

## Shape

- **Keep it to one to three sentences** in one paragraph, around 30 words. If it goes past 100 words, it's probably describing how the change works rather than what changed.
- **App:** say what a user sees or can now do, in the words a user would use. You can write it as an instruction ("Add Send and Receive buttons to the workspace Assets page …") or describe how it behaves now ("The wallet modal closes once …"). If the change has little on screen, like analytics, monitoring or performance, say what the app now does differently, such as what it records and where, and leave out how it's built.
- **Say why or who it affects** when that isn't obvious, like "based on user feedback" or "for DAOs that upgraded from 1.3 to 1.4". Whoever writes the release notes needs that part, and it's hard to recover once the PR is merged.
- **Kit:** start with the component or export in backticks, and say what someone using the package will notice. A `major` should name each export that was removed or changed and what replaces it. It can go past 30 words, but it shouldn't go past 100. If small additions ship with it, you can list them at the end as "New: `x`, `y`."
- **One change per changeset.** If a PR has unrelated fixes, each one gets its own changeset so it reads as its own entry. But a side effect of the same change belongs in the same entry, as part of the sentence.
- Use `patch` for a fix or a small improvement, `minor` for a feature, and `major` for a breaking kit change.
- End with a period and use US spelling.

## Easy to miss

- **Leave out implementation and review history.** File names, storage formats, internal refactors, "address review comments", the pixel values of a design pass, and anything that was added and then undone in the same PR don't help someone reading the changelog. That belongs in the PR description.
- **Don't duplicate an entry.** Before you add a changeset, check `.changeset/` for an unreleased one about the same change, because two near-identical changesets print twice in the changelog. If CI still needs a new file (the kit's "Check GovKit changeset" doesn't count an edited one), only describe what this PR adds.
- **For a tool only the team sees**, like a debug panel feature, write one sentence about what it is and who it's for. Don't walk through its UI.

## Before and after

Before, it walks through the UI:

> The debug panel's "Design system" group gets a "Show roles" switch for designers, with the list of flags right below it: while it is on, the hovered element is outlined and a small label lists its colour, text and spacing roles (inherited text roles and exceptions marked). Flag in the label (or Alt-click) notes the role the element should have; flagged elements of the page get a "Flagged" marker, …

After:

> Add a role inspector to the debug panel for designers: with "Show roles" on, hovering an element shows its color, text and spacing roles, and a designer can flag the role it should have and export the flags as Markdown or JSON. It only loads when the switch is on, so users who don't have the debug panel never receive it.
