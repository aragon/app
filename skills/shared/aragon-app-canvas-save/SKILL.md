---
name: aragon-app-canvas-save
description: Use when someone types /aragon-app-canvas-save, or asks to save what they changed on a claude.ai design canvas of the Aragon App prototypes into the repo.
---

Follow **Save a canvas** in `design/RUNBOOK.md`, and only that section. Read `design/README.md` first if this
session has not.

It ends with one commit on the ticket's branch, authored by the person and pushed, and with what changed told to
them frame by frame. Their canvas is not changed. No pull request unless they ask for one.

When the branch moved since the canvas got its files, `pull-canvas.cjs` merges the canvas's files three ways instead
of writing over the branch's; a conflict is shown to the person, never committed with markers. Mechanical rewrites
(class or token renames, reformatting) are pointed out before the commit.

The "Rules" and "Done when" of `skills/shared/aragon-app-canvas/SKILL.md` apply.
