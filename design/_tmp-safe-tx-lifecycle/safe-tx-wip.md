# Safe transactions redesign: work in progress

A running to-do list for the design work on the "Safe transaction life cycle — proposed" page. It changes as we go.
The recommendations live in `safe-tx-lifecycle-recommendations.md`, the analysis in `safe-tx-ux-brief.md`.

## The passes

1. **By surface** (in progress). Go through the brief's surfaces S1–S12 and design each one.
   - Built, with open points below: S9 Safe transaction stepper
   - Not started: S1 list structure, S2 row header, S3 approval card, S4 card buttons, S5 status line, S6 simulation, S7 actions area, S8 Transaction details, S10 create flow, S11 eligibility, S12 executed row
2. **By flow.** Walk F1–F7 end to end on the proposed page and fix what breaks between surfaces.
3. **Contradictions.** Go through the brief's section 6, plus "Recommendations we went back on" below.
4. **Coverage.** Check every line of the checklist below is solved, moved, or dropped on purpose, and every frame on the proposed page shows it.

## Stepper (S9): built on the proposed page

One dialog, `SafeTxStepperDialog`, mounted by every frame of the proposed page. The "app today" page and the Prototypes page keep the old dialogs.

- **Signing variant** (create, reject, approve): Prepare transaction → Sign message → Submit signature.
- **Transaction variant** (execute, approve on chain #31, approve and execute #12): the standard four steps.
- Titles: "Create transaction", "Approve transaction", "Reject transaction", "Execute transaction" (no "Safe").
- Same as the standard dialog: header, "Switch network" card, "Transaction not yet confirmed" card (after 90 seconds unconfirmed), the transaction variant's step labels, "Rejected by wallet", "Taking longer than expected", "Awaiting signature" / "Resend to wallet" / "Retry" / "Close", and the "Details" block explorer link, which stays once the transaction is sent.
- Different from the standard dialog:
  - the card shows the transaction (Safe name, NCS number), not a proposal
  - "No longer executable" on the first step when the transaction went stale
  - the signing variant reads "Sign message" (step and button) and "Submit signature", and fails with "Rejected by Safe queue"
  - when the Safe queue's answer is lost, the app checks by itself with a spinner; after a while Close becomes "Continue in background". No warning, no button
  - "Done" as the end button
- "Retry" never reopens the wallet: it resubmits the signature already made. Only "Resend to wallet" asks to sign again.
- New copy to review: the descriptions ("To approve the transaction, sign the message in your wallet." and so on), "Sign message", "Submit signature", "Rejected by Safe queue", "No longer executable".

**Stepper checklist (done, 18 December)**

- [x] #24, #25: the dialog shows an orange warning card where the standard alerts go. The "I understand" checkbox was removed on 21 December: the sign button is enabled. Built for approve and execute; the execute wording ("no code at this address yet") is built but no frame reaches it.
- [x] #32: built as the app does it for a vote on a proposal. A button clicked with no wallet connects one, then "Checking permissions"; a non-owner stops at "Not eligible to approve" / "You don’t meet the approval requirements." / "Safe ownership: Not an owner of this Safe" / "OK", and the sign dialog never opens. The strings are the app's with "vote" and "voting" replaced by the action.
- [x] "Index onchain data" shows only when the transaction goes on chain (execute, approve and execute, approve on chain #31), as in the standard dialog. Signing a message has no such step.
- [x] Signing variant keeps three steps. After the Safe queue accepts, the app tells Aragon's backend to fetch the transaction (create and approve both, checked in the code). It waits up to 5 seconds, ignores a failure and shows success anyway, so it is not a step: that wait belongs to "Submit signature".
- [x] #6, #29: no orange state and no "Re-check". The Submit signature step keeps its spinner while the app checks by itself; after a while Close becomes "Continue in background", as the standard dialog does for slow indexing, and the app keeps checking. Accepted: if the signature never arrived, there is no message; the row simply never shows it and the button is still there.
- [x] #47: same as every onchain transaction in the app. "Resend to wallet" first opens the app's "Your previous transaction may still succeed" dialog ("Retry transaction" / "Go back"). Now drawn.
- [x] #28: verified in the code. The standard dialog shows a declined network switch on the wallet step as "Rejected by wallet" with "Resend to wallet", and the blue "Switch network" card stays until the wallet is on the right network. The frame matches.
- [x] The card is the Transactions row header as it is: icon, Safe name, NCS number, the row's date line and its status tag. A transaction being created shows "Draft" and no date, as the publish dialog shows a proposal. "1 action" is gone. Once created it shows its date and real status. In the prototype the row and the card mount one shared part, WsListItemSummary.
- [x] Click-through flows in #1, #9, #14, #33 and #45: looked through by Evan (18 December). Phone width is still checked on three frames only.
- [x] #44: Reject adds your approval to the rejection already queued. Not verified: what the real Safe queue answers to a duplicate rejection.

**Found while building the stepper, but belonging to other surfaces**

- [ ] List (S2): if the backend call after signing fails, the owner sees "Done" but the row can show the old approval count for a short while. The list should show the owner's own approval or new transaction at once, without waiting for the backend.
- [ ] #12: entry point, not stepper. The stepper has an "Approve and execute" mode, but no button on the voting card opens it (S4).
- [ ] #42, #51: the row still says "Executed", not "Failed" (S2).
- [ ] #2: nothing offers to execute after creating on a one-approval Safe (S10).
- [ ] #13, #37: a non-owner sees no Approve or Execute button at all, so the stepper never opens. The recommendations want the buttons kept (#13) and Execute for anyone (#37) (S4, S11).
- [ ] The yellow panel text in each frame still describes today's dialogs.
- [ ] The standard-dialog prototype (`TxFlowDialog`, used by the DAO prototypes) hides the "Details" link after confirming. The app keeps it. Not fixed, since it is a current prototype.

**Decided in review (18 December)**

- #5: the number updates silently, like Safe{Wallet}.
- #6, #29: automatic check first, orange fallback after.
- #8: renamed "The Safe could not be read from the chain". It is the prepare step failing, not the queue.
- #44: Reject adds your approval to the queued rejection.
- Seven canvas comments from 18 December are answered in chat and are still open as threads on the canvas.

**Housekeeping**

- [ ] This file, the recommendations list and the brief exist only in the session's temporary folder. They need a durable home.
- [ ] The brief (`safe-tx-ux-brief.md`) predates the stepper: its S9 section and step names are out of date.

## Action array and Transaction details (S7, S8): next surface

Everything here is on the Transactions page, inside the expanded transaction. Nothing is built yet.

The hierarchy this follows: a transaction has two children, approving (the approval card and its buttons) and the action array; the array's children are the actions themselves. A fact is shown on the object it is about.

**Action array**

The array itself (the list as a whole):

- [x] **Late actions (#50): loading, not an error.** Built in proposed #50: the array shows its existing loading state (a skeleton row) instead of "The actions of this transaction could not be loaded. Try again later." "Total actions" shows a spinner with "Loading actions data" (the app's existing string) meanwhile, matching how the simulation rows show "Simulating"; the kit's summary has no loading value today, so that is a small kit change. The app keeps checking until they arrive. Note for implementation: the app's loading state draws one skeleton per known action, and here the count is not known yet, so it needs at least one row or it shows the "no actions" card.
- [x] **Late actions (#50): how long it loads.** The app's existing rule, unchanged: check again every 2 seconds, 10 times (about 20 seconds), as it does while actions decode. If the actions have not arrived by then, show today's message, "The actions of this transaction could not be loaded. Try again later." Built in proposed #50.

The actions themselves (one item in the list):

- [x] **The part that couldn't be read (#22).** Built in proposed #22 for the case where one more action runs than the app can fully read. It is one more item at the end of the list, built from the app's item for an action it cannot decode. Title: the function's name when the first four bytes of the data were read ("transfer" in the frame), else the app's "Unknown"; always with the warning icon, because the inputs were not read, so it says so while collapsed. Contract: its real name and address, because they were read. Inside: the app's alert for an action it cannot decode, with wording of its own (new, agreed 21 December): "Action is incomplete" / "Some of this action’s data is missing, so its effects may not be what you or whoever created it intend.", above the raw bytes. The existing wording said the app had trouble displaying fields, which is not what happened. "Total actions" counts it.
- [ ] **An action that runs another contract's code as the Safe (#25, with #23 and #24).** That specific action is marked. There can be more than one in a batch. Wording open: "unknown" is inaccurate, since the test is only "not Safe's batching contract".

Moved out of this section, because they are not about the array or its actions:

- **To approving:** a yellow button always opens a dialog that shows the warning, and that dialog's Sign button is yellow too, so the action keeps one colour across both steps (decided 21 December; built for #22, #24, #25). In the app the dialog footer needs a warning variant: the kit's has only primary and critical. Built for #22 with the card established for #25: "This transaction has an incomplete action" / "Some of an action’s data is missing, so its effects may not be what you or whoever created it intend." No checkbox.
- **To the transaction:** the row header's icon becomes the warning icon for #22, in the dialog's card too, with the tooltip "This transaction has an incomplete action". The warning icon on the incomplete action has the tooltip "Action is incomplete". Tooltips reuse strings already on screen and add none: the header's is the dialog card's title, the action's is its alert's title; in the app that is a change to the kit's action header.
- **To approving:** the yellow Approve and Execute buttons. Built for #22: the buttons carry the array-wide signal ("what is listed is not everything"), so no separate message above the list is needed, and the detail sits on the item. Not built yet for #25. Proposed rule, not confirmed: the buttons turn yellow when the actions shown are not the whole of what approving commits the owner to.
- **To the transaction:** "Failed" for #42 and #51, and what a rejection cancels for #45 (a rejection has no actions).

Proposed to drop, not confirmed yet:

- #42, #51's "These actions didn't execute.": "Failed" on the transaction covers its actions.

**Transaction details (new, collapsed, below the actions)**

- [ ] #26: add the section. It holds what "Verify transaction details" held in the review dialog.
- [ ] #26: when there is a refund, its first line reads "Pays up to 0.002 ETH for gas to whoever executes."
- [ ] #34, #49: explore an audit log: Created (by whom, when), each approval ("Approved 1 of 3", who, when), then "Waiting to execute" or "Executed".

## Recommendations we went back on

Add to this list whenever a recommendation is dropped or changed during design. These also go to the brief's section 6.

- **#2** — the intro and the offer to execute don't belong in the dialog; the create wizard should handle them.
- **#3** — likely out of date; see checklist.
- **#22: the message above the actions** ("This transaction is malformed and may not do what’s listed. Consider rejecting it."). Dropped: the yellow buttons say it for the whole array and the unread item says it in the list.
- **#22: "Approve stays enabled, with no message in the dialog."** Reversed: the button is yellow, so clicking it has to show the warning. The dialog now carries the warning card, as for #25.
- **#24, #25 (and #22): the "I understand…" checkbox that enabled Sign.** Removed: the warning card stays in the dialog, and the sign button is enabled without it.

## Checklist: every recommendation

DONE: 31 · Not started: 14 · In progress: 6 · Needs a check: 3 · Moved: 1

| Frame | Status | Situation | Where it stands |
|---|---|---|---|
| All | Not started | On every frame: count against the approvals needed ("1 of 3 approvals") |  |
| All | Not started | On every frame: hide the Votes pagination when all approvals fit on one page |  |
| #1 | DONE | Built but not yet sent to the Safe | Recommendation is "keep as is". |
| #2 | Moved | Your approval alone is enough | Not in the dialog. The create wizard says your approval is the only one needed; how to offer execute is open. |
| #3 | Needs a check | An owner approved it on chain before it was proposed | Probably out of date: written for the review dialog, which goes away. Decide if the wizard shows it or nothing does. |
| #4 | DONE | You declined the signature in your wallet | Stepper: "Rejected by wallet", "Resend to wallet". |
| #5 | DONE | Another transaction took its number while you reviewed it | Stepper: number updates silently. Recommendation changed from the original notice. |
| #6 | DONE | Your transaction was sent but no answer came back | Stepper: automatic check with a spinner, then "Continue in background". No orange state. |
| #7 | DONE | The Safe queue refused your transaction | Stepper: short error line on the failed step. |
| #8 | DONE | The Safe could not be read from the chain | Stepper: "Unable to prepare transaction" with "Retry". Frame renamed. |
| #9 | Not started | You are eligible to approve it |  |
| #10 | Not started | Proposed by a delegate so there are no approvals |  |
| #11 | Not started | You approved and waiting for others |  |
| #12 | In progress | You are eligible to approve and execute it at the same time | Stepper strings done ("Approve and execute"). Entry point open: no button on the voting card opens it (S4). |
| #13 | Not started | Viewed by a wallet that is not an owner | A non-owner sees no buttons, so no dialog opens. Buttons and gate not built (S4, S11). |
| #14 | DONE | No wallet connected | Buttons connect a wallet, then "Checking permissions", then the dialog. Same as #32. |
| #15 | DONE | An owner approved it on chain | Recommendation is "keep as is". |
| #16 | DONE | The Safe now needs 4 approvals instead of 3 | Recommendation is "keep as is". |
| #17 | DONE | An owner who approved it was removed | Recommendation is "keep as is". |
| #18 | Needs a check | The details from the queue or our backend do not match its hash | Hash check fails the first step. Check with Kay. |
| #19 | DONE | The Safe and the Safe queue disagree on its version | Removed with the review dialog. Nothing goes on the page: the app already computes the hashes with the version read on chain. |
| #20 | Needs a check | Two readings of what it does disagree | Warning gone from the dialog, no place on the page yet. Check with Kay. |
| #21 | DONE | Its hash cannot be checked | Removed with the review dialog. Nothing goes on the page. (To look through at the end: its reason relies on the hash check before signing, see #18.) |
| #22 | DONE | Part of it could not be read | Built: the incomplete action as an item in the list, yellow Approve and Sign, the warning card in the dialog, the warning icon on the row header. |
| #23 | In progress | It delegate-calls an address whose code could not be read | No state of its own anymore; any address other than Safe's batching contract gets #25's warning. Left: #25's page part, and engineering skips the code read for the batching contract. |
| #24 | In progress | It delegate-calls an address with no code | Merged into #25. Dialog part built. Left: #25's page part. |
| #25 | In progress | It delegate-calls an unknown contract | Dialog part built. Left, on the page: the warning next to the actions and the yellow Approve button (S7, S4). |
| #26 | Not started | It pays a gas refund out of the Safe | Warning gone from the dialog. Its place on the page is not designed (S7, S8). |
| #27 | DONE | You declined the approval in your wallet | Stepper: "Rejected by wallet", "Resend to wallet". |
| #28 | DONE | You declined the switch to the Safe's network | Stepper: standard "Switch network" card. |
| #29 | DONE | Your approval was sent but no answer came back | Stepper: automatic check with a spinner, then "Continue in background". No orange state. |
| #30 | DONE | The Safe queue refused your approval | Stepper: short error line on the failed step. |
| #31 | DONE | Your owner wallet is a smart contract, and this Safe's version doesn't accept its signatures | Stepper: the approval goes on chain (transaction variant). |
| #32 | DONE | You connected a wallet that is not an owner | "Not eligible to vote" dialog before any sign dialog, copied from proposal voting, with "vote" replaced by the action. |
| #33 | DONE | You are eligible to execute it | Recommendation is "keep as is". |
| #34 | Not started | Others approved it and you are eligible to execute it |  |
| #35 | Not started | Approved, but waiting behind an earlier transaction |  |
| #36 | Not started | Approved, but the transaction before it does not exist |  |
| #37 | Not started | Approved, and viewed by a wallet that is not an owner |  |
| #38 | DONE | The Safe now needs 2 approvals instead of 3 | Recommendation is "keep as is". |
| #39 | Not started | Ops Safe changed its own owners, so its approval no longer counts |  |
| #40 | DONE | You declined the execution in your wallet | Stepper: "Rejected by wallet", "Resend to wallet". |
| #41 | DONE | Your wallet refused to send the execution | Stepper: short error line on the failed step. |
| #42 | In progress | Your execution went through, but the transfer failed | Stepper finishes as normal (done). Tag "Failed" and "These actions didn't execute." not designed (S2, S7). |
| #43 | DONE | The Safe raised its requirement before you clicked Execute | Stepper: short error line on the failed step. |
| #44 | In progress | Another owner proposed a rejection | Reject adds your approval to the queued rejection (done). How competing transactions are shown: exploration open. |
| #45 | Not started | The rejection is ready to execute |  |
| #46 | Not started | Another transaction was proposed on the same number |  |
| #47 | DONE | You sent the execution | Stepper: spinner on "Confirm transaction", standard warning after 90 seconds. |
| #48 | DONE | Another owner sent the execution | Recommendation is "keep as is". |
| #49 | Not started | Executed |  |
| #50 | DONE | Executed without the Safe queue and actions come late | Actions show the list's loading state instead of the error. |
| #51 | Not started | Executed, but the transfer failed |  |
| #52 | DONE | Replaced by another transaction | Recommendation is "keep as is". |
| #53 | DONE | Cancelled by a rejection | Recommendation is "keep as is". |
| #54 | DONE | Deleted from the Safe queue | Recommendation is "keep as is". |
| #55 | DONE | Deleted while your page was open | Stepper: "No longer executable" on the first step. |

## Questions for other people

- [ ] Kay, #18: the hash check fails the first step with "Unable to prepare transaction". Is that the right place and wording?
- [ ] Kay, #20: does "two readings of the transaction disagree" need any message? If yes, it goes in the actions area.

<!-- changes:start -->
## What "proposed" changes from the app today

Every difference between the canvas pages "app today" and "proposed", for review. Frame numbers are the same on both pages, so each line can be checked by opening the two frames side by side. The same lines are in the blue changelog note under each proposed frame. This section is written by the generator that writes the frames: do not edit it by hand.

### On every frame

- The "Review Safe transaction" dialog is gone. Create, approve, reject and execute open the Safe transaction stepper, built on the app's standard transaction dialog. Signing a message has the steps Prepare transaction, Sign message, Submit signature; an onchain transaction keeps the standard steps.
- The card in that dialog is the Transactions row header as it is (date line and status tag). A transaction being created shows "Draft" and no date, then its real status once created.
- With no wallet connected, Approve, Reject and New transaction connect a wallet and check eligibility first ("Checking permissions"), as voting on a proposal does.

### Frame by frame

| Frame | Situation | What differs from the app today |
| --- | --- | --- |
| #4 | You declined the signature in your wallet — DRAFT | "Rejected by wallet" on the Sign message step, with "Resend to wallet". |
| #5 | Another transaction took its number while you reviewed it — DRAFT | The number updates to 13 with no message and the flow continues. |
| #6 | Your transaction was sent but no answer came back — DRAFT | The Submit signature step keeps its spinner while the app checks by itself. After a while (5 seconds here) Close becomes "Continue in background"; the check then finds the signature and the step completes. No orange state and no "Re-check" button. |
| #7 | The Safe queue refused your transaction — DRAFT | "Rejected by Safe queue" on the Submit signature step, with "Retry". |
| #8 | The Safe could not be read from the chain — DRAFT | "Unable to prepare transaction" on the first step, with "Retry". |
| #14 | No wallet connected — AWAITING_CONFIRMATIONS | Approve, Reject and New transaction connect a wallet and check eligibility first ("Checking permissions"); an owner then goes on to the dialog. |
| #18 | The details from the queue or our backend do not match its hash — AWAITING_CONFIRMATIONS | The hash check fails the first step ("Unable to prepare transaction"). Open: check with Kay. |
| #19 | The Safe and the Safe queue disagree on its version — AWAITING_CONFIRMATIONS | The review warning no longer shows in the dialog, so the frame opens on the row with the dialog closed. Its place on the page (actions, Transaction details) is not designed yet. |
| #20 | Two readings of what it does disagree — AWAITING_CONFIRMATIONS | The review warning no longer shows in the dialog, so the frame opens on the row with the dialog closed. Its place on the page (actions, Transaction details) is not designed yet. |
| #21 | Its hash cannot be checked — AWAITING_CONFIRMATIONS | The review warning no longer shows in the dialog, so the frame opens on the row with the dialog closed. Its place on the page (actions, Transaction details) is not designed yet. |
| #22 | Part of it could not be read — AWAITING_CONFIRMATIONS | The frame draws the case where one more action runs than the app can fully read (its stated data length runs past the end of the bundle). That action is one more item at the end of the list, built from the app's item for an action it cannot decode: titled with the function's name, "transfer", which sits in the first four bytes of the data and was read, with the warning icon because its inputs were not; then the contract's name and address, which were read; inside, in the app's alert for an action it cannot decode, new wording: "Action is incomplete" / "Some of this action’s data is missing, so its effects may not be what you or whoever created it intend.", above the raw bytes. "Total actions" counts 2. Approve (and Execute) take the kit's yellow warning button, and the dialog they open shows the warning card established for #25: "This transaction has an incomplete action" and the same sentence. No checkbox: Sign message is enabled, and it is yellow like Approve. The row header's icon becomes the warning icon, in the dialog's card too. Both warning icons say why on hover, each with a string already on screen: the header's is the dialog card's title, "This transaction has an incomplete action"; the action's is its alert's title, "Action is incomplete" (a change to the kit's action header; the frame uses the browser's own tooltip there). No message above the list. The frame opens on the row with the dialog closed, and lists a second, ordinary transaction (NCS-13) below it for comparison. Not drawn: a bundle that will fail outright (a wrong action type), which needs only the "Executable" row reading "Likely to fail"; and leftover bytes too short to hold an address. |
| #23 | It delegate-calls an address whose code could not be read — AWAITING_CONFIRMATIONS | The review warning no longer shows in the dialog, so the frame opens on the row with the dialog closed. Its place on the page (actions, Transaction details) is not designed yet. |
| #24 | It delegate-calls an address with no code — AWAITING_CONFIRMATIONS | The dialog shows an orange warning card, "This transaction runs code from an unknown address", above the transaction. No checkbox: Sign message is enabled, and it is yellow like the button that opened the dialog. The warning next to the actions and the yellow Approve button are not designed yet. |
| #25 | It delegate-calls an unknown contract — AWAITING_CONFIRMATIONS | The dialog shows an orange warning card, "This transaction runs code from an unknown address", above the transaction. No checkbox: Sign message is enabled, and it is yellow like the button that opened the dialog. The warning next to the actions and the yellow Approve button are not designed yet. |
| #26 | It pays a gas refund out of the Safe — AWAITING_CONFIRMATIONS | The review warning no longer shows in the dialog, so the frame opens on the row with the dialog closed. Its place on the page (actions, Transaction details) is not designed yet. |
| #27 | You declined the approval in your wallet — AWAITING_CONFIRMATIONS | "Rejected by wallet" on the Sign message step, with "Resend to wallet". |
| #28 | You declined the switch to the Safe's network — AWAITING_CONFIRMATIONS | The standard "Switch network" card, then "Rejected by wallet" on the Sign message step. |
| #29 | Your approval was sent but no answer came back — AWAITING_CONFIRMATIONS | The Submit signature step keeps its spinner while the app checks by itself. After a while (5 seconds here) Close becomes "Continue in background"; the check then finds the signature and the step completes. No orange state and no "Re-check" button. |
| #30 | The Safe queue refused your approval — AWAITING_CONFIRMATIONS | "Rejected by Safe queue" on the Submit signature step, with "Retry". |
| #31 | Your owner wallet is a smart contract, and this Safe's version doesn't accept its signatures — AWAITING_CONFIRMATION | The approval is sent as an onchain transaction (the transaction variant), not refused. |
| #32 | You connected a wallet that is not an owner — AWAITING_CONFIRMATIONS | After connecting, the app checks eligibility before any dialog opens, as it does for a vote on a proposal: "Checking permissions", then "Not eligible to approve" / "You don’t meet the approval requirements." with "Safe ownership: Not an owner of this Safe" and "OK". The sign dialog never opens. The strings are the app's with "vote" and "voting" replaced by the action. |
| #40 | You declined the execution in your wallet — AWAITING_EXECUTION | "Rejected by wallet" on the Sign transaction step, with "Resend to wallet". |
| #41 | Your wallet refused to send the execution — AWAITING_EXECUTION | "Rejected by wallet" on the Sign transaction step, with "Resend to wallet". |
| #42 | Your execution went through, but the transfer failed — FAILED | The stepper finishes as normal. The row still says "Executed": the "Failed" tag is not designed yet. |
| #43 | The Safe raised its requirement before you clicked Execute — AWAITING_CONFIRMATIONS | "No longer executable" on the first step. |
| #44 | Another owner proposed a rejection — AWAITING_CONFIRMATIONS | Reject transaction adds your approval to the rejection already queued, in the signing dialog titled "Reject transaction". |
| #47 | You sent the execution — EXECUTION_PENDING | Opens on the Confirm transaction step with a spinner, as the standard dialog waits for a block. After 90 seconds (6 here) the standard warning and "Resend to wallet" appear; clicking it first opens the app's "Your previous transaction may still succeed" dialog ("Retry transaction" / "Go back"), as for every onchain transaction. |
| #50 | Executed without the Safe queue and actions come late — SUCCESS | The actions show the list's existing loading state (a skeleton row, the footer disabled) instead of "The actions of this transaction could not be loaded. Try again later." "Total actions" shows a spinner with "Loading actions data" (the app's existing string) until the count is known, the way the simulation rows show "Simulating". The app checks again every 2 seconds, 10 times (about 20 seconds), the rule it already uses while actions decode. If they have not arrived by then, it shows today's message. |
| #55 | Deleted while your page was open — REMOVED_FROM_SERVICE | "No longer executable" on the first step. |

Frames with only the changes listed under "On every frame": #1, #2, #3, #9, #10, #11, #12, #13, #15, #16, #17, #33, #34, #35, #36, #37, #38, #39, #45, #46, #48, #49, #51, #52, #53, #54.

### What the app does not have today

What the frames use that a developer has to add, as far as it has been checked: the wording of the dialogs and of #22, #24, #25, #32 and #50 was compared with the app's string file. A full pass over every frame is still to do.

**Wording that is new:**

- Step labels: "Sign message", "Submit signature".
- Step states: "Rejected by Safe queue", "No longer executable".
- Dialog descriptions: "To create the transaction, sign the message in your wallet." and the same sentence for reject and approve; "To approve the transaction, confirm the onchain transaction in your wallet." and the same sentence for execute and for approve and execute.
- Eligibility dialog: "Not eligible to approve", "Not eligible to reject", "Not eligible to create a transaction", each with "You don’t meet the approval requirements." (or rejection, or transaction creation). The app's existing strings with "vote" replaced.
- #22: "Action is incomplete" / "Some of this action’s data is missing, so its effects may not be what you or whoever created it intend."; in the dialog, "This transaction has an incomplete action" / "Some of an action’s data is missing, so its effects may not be what you or whoever created it intend."
- #24, #25: "This transaction runs code from an unknown address" / "That code can do anything with the Safe, including changing its owners." / "There's no code at this address yet, so executing now won't do anything."

**Changes to the shared UI kit:**

- Dialog footer: a warning style for its main button (it has only the normal and the red one). Used by #22, #24, #25.
- Action header: a tooltip on its warning icon. Used by #22.
- Action item: its alert takes the wording of the case (the frames replace "Action had issues with decoding" for #22).
- Executed transaction summary: a loading value for "Total actions" (a spinner with "Loading actions data"). Used by #50.

**Changes to app components:**

- Transactions row header: its icon can be the warning icon and can carry a tooltip. Used by #22.
- Safe approval card: Approve and Execute can take the warning style. Used by #22.
- The app keeps what it read of an incomplete action, to show it as an item. Today it discards it. Used by #22.

### Canvas parts

- New: `SafeTxStepperDialog` (the stepper), `SafePermissionCheckDialog` (the eligibility check), `WsListItemSummary` (the row header, shared by the row and the stepper's card).
- Changed: `SafeTxLifecycle` (the proposed page mounts it).
- Frozen copy of the app today: `SafeTxLifecycleToday` and the `SafeLc*` frames. Not to be edited by hand; they catch up from the app.
<!-- changes:end -->
