# Safe transactions redesign: work in progress

A running to-do list for the design work on the "Safe transaction life cycle — proposed" page. It changes as we go.
The recommendations live in `safe-tx-lifecycle-recommendations.md`, the analysis in `safe-tx-ux-brief.md`.

## The passes

1. **By surface** (in progress). Go through the brief's surfaces S1–S12 and design each one.
   - Done: S9 Safe transaction stepper, S7 actions area
   - Temporary solution: S8 Transaction details (Settings tab)
   - Built: entry points (#2, #12, #56, #57, #58). Ticket: APP-1639.
   - Not started, sections below: S3 approval card, S4 card buttons, S5 status line, S10 create flow
   - Not started: S1 list structure, S2 row header, S6 simulation, S11 eligibility, S12 executed row
2. **By flow.** Walk F1–F7 end to end on the proposed page and fix what breaks between surfaces.
3. **Contradictions.** Go through the brief's section 6, plus "Recommendations we went back on" below.
4. **Coverage.** Check every line of the checklist below is solved, moved, or dropped on purpose, and every frame on the proposed page shows it.

## Stepper (S9): built on the proposed page

One dialog, `SafeTxStepperDialog`, mounted by every frame of the proposed page. The "app today" page and the Prototypes page keep the old dialogs.

- **Signing variant** (create, reject, approve): Prepare transaction → Sign message → Submit signature.
- **Transaction variant** (execute, approve on chain #31, approve and execute #12): the standard four steps.
- Titles: "Queue transaction", "Approve transaction", "Reject transaction", "Execute transaction" (no "Safe").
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
- [x] #42, #51: the row says "Failed" (S2).
- [ ] The yellow panel text in each frame still describes today's dialogs.
- [ ] The standard-dialog prototype (`TxFlowDialog`, used by the DAO prototypes) hides the "Details" link after confirming. The app keeps it. Not fixed, since it is a current prototype.

**Decided in review (18 December)**

- #5: the number updates silently, like Safe{Wallet}.
- #6, #29: the app checks by itself; no orange state.
- #8: renamed "The Safe could not be read from the chain". It is the prepare step failing, not the queue.
- #44: Reject adds your approval to the queued rejection.
- Seven canvas comments from 18 December are answered in chat and are still open as threads on the canvas.

**Housekeeping**

- [x] This file and the generator are kept on the design branch in `design/_tmp-safe-tx-lifecycle/`, as temp files to remove at handover.
- [ ] The brief (`safe-tx-ux-brief.md`) predates the stepper: its S9 section and step names are out of date.

## Action array and Transaction details (S7, S8): done, Transaction details temporary

Everything here is on the Transactions page, inside the expanded transaction. Nothing is built yet.

The hierarchy this follows: a transaction has two children, approving (the approval card and its buttons) and the action array; the array's children are the actions themselves. A fact is shown on the object it is about.

**Action array**

The array itself (the list as a whole):

- [x] **Late actions (#50): loading, not an error.** Built in proposed #50: the array shows its existing loading state (a skeleton row) instead of "The actions of this transaction could not be loaded. Try again later." "Total actions" shows a spinner with "Loading actions data" (the app's existing string) meanwhile, matching how the simulation rows show "Simulating"; the kit's summary has no loading value today, so that is a small kit change. The app keeps checking until they arrive. Note for implementation: the app's loading state draws one skeleton per known action, and here the count is not known yet, so it needs at least one row or it shows the "no actions" card.
- [x] **Late actions (#50): how long it loads.** The app's existing rule, unchanged: check again every 2 seconds, 10 times (about 20 seconds), as it does while actions decode. If the actions have not arrived by then, show today's message, "The actions of this transaction could not be loaded. Try again later." Built in proposed #50.

The actions themselves (one item in the list):

- [x] **The part that couldn't be read (#22).** Built in proposed #22 for the case where one more action runs than the app can fully read. It is one more item at the end of the list, built from the app's item for an action it cannot decode. Title: the function's name when the first four bytes of the data were read ("transfer" in the frame), else the app's "Unknown"; always with the warning icon, because the inputs were not read, so it says so while collapsed. Contract: its real name and address, because they were read. Inside: the app's alert for an action it cannot decode, with wording of its own (new, agreed 21 December): "Action is incomplete" / "Some of this action’s data is missing, so its effects may not be what you or whoever created it intend.", above the raw bytes. The existing wording said the app had trouble displaying fields, which is not what happened. "Total actions" counts it.
- [x] **An action that runs code from an external contract address (#23, #24, #25: one state).** Built in the three proposed frames, marked the way #22 is: the warning icon on that action with the tooltip "Runs code from an external contract address", and inside it an alert with that title and "This action runs another contract's code as if it were the Safe's own." There can be more than one such action in a batch; each is marked.
- [x] **#23, #24, #25: wording.** The warning says what the call does, "runs code from an external contract address", and no longer calls the address unknown: the app shows the address and often the contract's name.

Moved out of this section, because they are not about the array or its actions:

- [x] **To approving (#22, #23, #24, #25).** Approve and Execute are yellow when any action in the transaction carries a warning. A yellow button always opens a dialog that shows the warning, and that dialog's Sign button is yellow too, so the action keeps one colour across both steps (decided 21 December). The dialog's warning card reads "This transaction has an incomplete action" for #22 and "Runs code from an external contract address" for #23, #24 and #25. No checkbox. The buttons carry the transaction-wide signal, so there is no separate message above the action list; the detail sits on the action. In the app the dialog footer needs a warning variant: the kit's has only primary and critical.
- [x] **To the transaction (#22, #23, #24, #25).** the row header's icon becomes the warning icon, in the dialog's card too. Its tooltip is the dialog card's title: "This transaction has an incomplete action" for #22, "Runs code from an external contract address" for #23, #24 and #25. The flagged action's warning icon has its alert's title as its tooltip: "Action is incomplete" for #22, "Runs code from an external contract address" for the others. Tooltips reuse strings already on screen and add none; in the app the action's tooltip is a change to the kit's action header.
- [x] **To the transaction (#42, #51).** the status tag reads "Failed", in red, where the app says "Executed". Nothing inside the row changes.
- [ ] **To the transaction (#45).** What a rejection cancels (a rejection has no actions). Not started.

**Transaction details (new, collapsed, below the actions)**

- [x] **#26, temporary.** What "Verify transaction details" held in the review dialog is parked in the approval card's Settings tab, on every transaction: Nonce, Safe tx gas, Base gas, Gas price, Gas token, Refund receiver, Domain hash, Message hash, Transaction hash (hashes and addresses in their short form, the full value in the popover, as everywhere in the app). With a refund, a "Gas refund" line comes first: "Pays up to 0.002 ETH for gas to whoever executes." Decided 22 December as a stopgap so nothing is lost.
- [ ] **#26, the proper place.** The Settings tab is not the right home (it describes the Safe, not one transaction, and an executed transaction has no approval card). Not designed.
- [ ] #34, #49: explore an audit log: Created (by whom, when), each approval ("Approved 1 of 3", who, when), then "Waiting to execute" or "Executed".

## Entry points (create, approve or reject and execute): done. Ticket: APP-1639

When the owner's own signature is the last one the transaction needs, the button that would open the dialog opens a menu instead, so the owner chooses between signing and executing in one wallet transaction, or signing only. The button keeps its label and gains a dropdown arrow. It keeps its color too: a yellow button opens the same menu and stays yellow. In every other case the button has no arrow and opens the dialog directly.

**Create and execute (#2)**

- [x] **#2, the button.** In the wizard, "Create transaction" opens a menu: "Create and execute" and "Create only". Shown when the Safe needs one approval and nothing else waits in its queue (Safe's own condition). "Create and execute" opens the transaction dialog titled "Create and execute" ("To create and execute the transaction, confirm the onchain transaction in your wallet."), which ends on "Executed". "Create only" opens "Queue transaction" as before.

**Approve and execute (#12)**

- [x] **#12, the button.** On the card, "Approve transaction" opens a menu: "Approve and execute" and "Approve only". Shown when your approval is the last one needed and the transaction is the next one the Safe runs. It applies to any transaction that meets the condition (#12, #16 and #17 on the page). "Approve and execute" opens the transaction dialog of that name; "Approve only" opens the signing dialog as before.

New strings, not in the app: the six menu labels, and the title and sentence of the "Create and execute" and "Reject and execute" dialogs.

**Reject and execute (#56, #57, #58)**

- [x] **#56, the button.** A rejection is queued one approval short and you have not approved it. "Reject transaction" opens a menu: "Reject and execute" and "Reject only". "Reject and execute" opens the transaction dialog titled "Reject and execute" ("To reject the transaction and execute the rejection, confirm the onchain transaction in your wallet."): one wallet transaction adds your approval to the queued rejection and executes it. "Reject only" adds your approval, as in #44.
- [x] **#57, the button.** The Safe needs one approval and no rejection is queued. The same menu; "Reject and execute" creates and executes the rejection in one wallet transaction, and "Reject only" queues it as before. Safe's own app does not offer this on a new rejection.

- [x] **#58, the rejection's own row.** The same situation as #56, opened on the rejection's row. Its "Approve transaction" button is the #12 menu, and "Approve and execute" there is the same wallet transaction as "Reject and execute" in #56. The app's list opens one row at a time, so the two ways in are two frames.

Both apply only when the transaction being rejected is the next one the Safe runs. #56, #57 and #58 were added at the end of both pages so that no frame was renumbered.

## Approval card (S3, S4, S5): first mock on the proposed page, iterating

**Mock 1 (23 December), on every frame of the proposed page that shows the card:**

- The "Approval" heading, "reached / not reached" and its icon are gone. The stat is the bar (all members, the tick at the threshold) and one line: "1 of 5 owners approved" on the left and "3 required" on the right.
- The Votes tab is gone. An activity log sits under the stat: who created it (or proposed it, for a delegate), one line per approval in time order, each with its date, then a grey last line: "Waiting for 2 more approvals" or "Ready to execute".
- No tabs. What the Settings tab held is a card of its own, "Transaction details", between the approval card and the simulation, collapsed. #26 (gas refund) opens with it expanded. It replaces the temporary home in the Settings tab (see "#26, the proper place").
- The bar turns blue once the approvals needed are in, and is grey until then, as the kit's progress item does by default. This reverses a deliberate rule in the app today: SafeMultisigProposalVotingBreakdownView keeps the bar grey until the transaction is executed. A Safe that is a body of a staged proposal uses the same component.
- Each log line is the person, then what they did: avatar, name, "created" / "approved" / "executed". The avatar stays beside the name, and both line up down the log.
- "Transaction details" holds only what is fixed with the transaction. Removed from it: "Required confirmations", "Current Safe nonce" and the Safe's version, because they can change without the transaction changing.
- The simulation card is gone. "Simulate transaction" is a secondary button between Approve or Execute and Reject, and opens the app's "Simulate actions" dialog (the one the create flows use). Both strings are the app's. Opened from a transaction, the dialog shows the kit's "Simulate again" beside "View on Tenderly", as on a proposal page, and its footer is a single "Close" (the create flow keeps "Continue" and "Cancel").
- The card, its log and "Transaction details" stay on an executed transaction (#49, #51, #52, #53), without buttons. The summary block ("Executed by", "Total actions", "Transaction", "Executed on") is gone: the log ends with "Executed by" and the date, and the onchain transaction is the last line of "Transaction details" ("Transaction", the kit's label). Executed without the Safe service (#50), the approvals are not known, so the card shows only the "Executed by" line and no count.
- The Simulate button stays secondary and keeps its label. It never shows the result itself. When the last simulation failed (#59, new frame at the end of both pages) the warning sits on the action at risk: the main button is yellow, the row header gets the warning icon, and the sign dialog shows a warning card "Likely to fail" / "The last simulation of this transaction failed." (the title is the kit's string, the sentence is new). A state with no main button shows only the row's warning icon.
- The buttons and the alerts are unchanged.
- "Transaction details" is not yet on an executed transaction (#49).
- New strings, not in the app: "N of M owners approved", "N required", "Waiting for N more approvals", "Ready to execute". The log's rows are drawn by hand; the kit has no log component.
- "Every frame: the count" below is dropped: the bar spans all members, so "1 of 3 approvals" would contradict it. The threshold is written as a number instead.
- Not decided: whether the tabs stay, the log on an executed transaction (#49), and what the lines below still need once the log exists.

The card inside the expanded transaction: the approval count, the Breakdown, Votes and Settings tabs, the Approve, Reject and Execute buttons, and the line under the card. Built so far: the yellow buttons, the eligibility check behind the buttons, and the temporary rows in the Settings tab.

**The count and the tabs**

- [ ] **Every frame: the count.** The card counts against the approvals needed, not all owners: "1 of 3 approvals" where it says "1 of 5 members" today.
- [ ] **Every frame: the Votes tab.** Hide the pagination "x of y Confirmations" under the list when every approval fits on one page. With its full bar it looks like an approval count.
- [ ] **#9, #16, #17.** Nothing changes apart from the count above. #16 then reads "3 of 4 approvals" and #17 "2 of 3 approvals", which already says one more is needed; the card does not say why.
- [x] **#15, #38.** Keep as is. An approval made on chain counts exactly like a signed one (#15), and the card shows the current requirement (#38).
- [ ] **#10.** Show "Proposed by dmitri.eth for kofi-mensah.eth" on the row or on the card. Which of the two is open.
- [ ] **#39.** Stop counting and showing Ops Safe's approval, as for an owner who left. The card reads 2 of 3 and the row is not Executable.
- [x] **#26.** The Settings tab lists the transaction's fields and hashes for now. Same as "#26, temporary" under Transaction details; its proper place is still open there.
- [ ] **#49.** An executed transaction has no approval card, so who approved it is gone. Review what it shows; the audit log (#34, #49 under Transaction details) could cover it.

**The buttons**

- [x] **#33.** Keep as is.
- [x] **#22, #23, #24, #25.** Approve and Execute are yellow when an action carries a warning. Same as "To approving" under the action array.
- [x] **#14, #32.** Approve and Reject connect a wallet if there is none, then check eligibility before any dialog. Same as #32 in the stepper checklist.
- [x] **#31.** Approve stays enabled for an owner that is a smart contract wallet and sends the approval on chain. Built in the stepper's transaction variant.
- [x] **#44.** When a rejection is already queued, Reject adds your approval to it. Same as #44 in the stepper checklist.
- [ ] **#13.** A connected wallet that is not an owner keeps the buttons, and Approve opens the eligibility dialog built for #32. Today that wallet sees no buttons, so nothing opens.
- [ ] **#37.** Once the approvals are in, Execute is offered to any connected wallet, owner or not. Today a non-owner sees no Execute button.

**Under the card**

- [ ] **#11.** After you approved, a line says how many more are needed and who can give them: "Waiting for 2 more approvals, from kofi-mensah.eth, lenaweber.eth, tomas-ruiz.eth or yuki-sato.eth".
- [ ] **#34.** Do not add "You have not approved". Explore whether #33 shows "You approved" instead. The audit log it also asks for is the #34, #49 line under Transaction details.
- [ ] **#35.** A warning, "NCS-12 must run first.", linking the transaction the Safe runs next (not the one directly in front). The recommendation does not say where it sits. Its "Blocked" tag belongs to the row header (S2) and the Queue and History split to the list (S1).
- [ ] **#36.** Same as #35, reading "Transaction 12 must run first" with no link.
- [ ] **#44, #45, #46.** How transactions that compete for one number are shown is an open exploration and belongs to the list (S1). One of its options keeps today's orange alert in the card, "A rejection of this transaction is queued."

## Moved from the Sandbox to "proposed"

Decided by comparing #22 on both pages. Only these five; the rest of the Sandbox is still exploring.

- [x] The actions are one joined list (the kit's draft "joined" accordions).
- [x] The order is approvals, actions, "Transaction details".
- [x] The approval count is a bold line above the bar ("1 of 5 owners approved"), with "3 required" on its right.
- [x] "More" under the actions is gone, and "Expand all" with it. The download moved, see below.
- [x] "Waiting for 2 more approvals" stays as the last line of the log.
- [x] A long log folds its middle (#60, a Safe with 10 owners). Up to 8 entries (created by, and each approval) all show; from 9 on: the first two entries (created by, the first approval), a break in the timeline with one button, "Show N hidden approvals", then the last two approvals and the closing line. The button opens the rest in place. It never hides fewer than 5. The rule is that of Material UI's breadcrumbs (everything up to 8 items). The string is new.
- [x] Whenever the main button (Approve or Execute) is yellow, its tooltip says why, with the same text as the warning icon at the top of the row: "This transaction has an incomplete action" (#22), "Runs code from an external contract address" (#23, #24, #25), "This transaction is likely to fail" (#59; the icon said "Likely to fail" before).
- [x] The download is an icon-only ghost button (the kit's Button, medium) at the far right of the approval card's button row, on every frame that lists actions, with the tooltip "Download actions as JSON" (the app's own string). On the header of "Transaction details" it looked like it downloads the details.
- [ ] Kit change for it: an option on Button, such as `edge="end"`, that cancels the button's own padding on that side, so the icon lines up with the edge of the card's content.
- [ ] To confirm: on an executed transaction, which has no other buttons, the download sits alone at the bottom right of the approval card.

## Sandbox: the information hierarchy, exploring

A page of its own on the canvas ("Sandbox"), a copy of "proposed". Nothing in it changes "proposed" or "app today", and nothing in it is decided. Its page note says what it tries and how it answers each of the eight hierarchy problems. In short, top to bottom, each level with its own look:

- the title says what the transaction does, with its status;
- approving is one card right under it: the count, the log, any alert, the buttons (Approve or Execute, Simulate, Reject);
- the actions are one joined list, with no footer. "Joined" is the draft variant of the kit's accordion (https://claude.ai/artifact/JHuKJbewTaYJwZWoJhfghF, with its patch to the kit). The transactions stay separate cards, because each has its own status and its own decision;
- "Transaction details" is a closed card at the bottom; opened, it is a definition list with a line under every row. "Download as JSON" is an icon on its header, left of the caret and drawn like it (round, grey), with that name as its tooltip. It shows only when there are actions to download. The kit's accordion header has no place for a second control, so this is a small change to the kit.

Tried and dropped: a grey "record" section holding the log and the details; an "Actions" heading with a count; no cards at all, with the actions above approving and the details under the title (flat, and the approvals were off screen with many actions); "Transaction details" as a text link (opened, its fields had nothing to hold them); a footer under the actions with "Simulate transaction" and "More" (a new kind of card, and it took Simulate away from the decision); "Expand all"; a sentence on each action saying what it does ("2,500 USDC to lenaweber.eth"); the download as a boxed button on the header of the details (it clashed with the caret), or as the last row inside them (too hidden); the download beside the details card instead of on it (opened, it left an empty column).

## Create flow (S10): not started

The "Create transaction" wizard page, the dialog it opens, and what the owner sees right after creating. Built so far: the dialog (the stepper's signing variant) and the eligibility check on "New transaction".

**The wizard page**

- [x] **#1.** Keep as is: the page with the actions filled in and its "Create transaction" button.
- [x] **#14, #32.** "New transaction" connects a wallet if there is none, then checks eligibility; a non-owner gets "Not eligible to create a transaction" and the wizard's dialog never opens. Same as #32 in the stepper checklist.
- [ ] **#3.** "kofi-mensah.eth already approved this transaction on chain (1 of 3)." was written for the review dialog, which is gone. Decide whether the wizard shows it or nothing does.
- [ ] **#46.** Once people can choose a number, the create flow shows when a number is already taken and warns before skipping one (#36). Choosing a number is not designed.

**The dialog**

- [x] **Every create frame.** The dialog is titled "Queue transaction", with "To queue the transaction, sign the message in your wallet." The wizard button that opens it stays "Create transaction".
- [x] **#4, #5, #6, #7, #8.** What goes wrong while creating is handled in the stepper: see the stepper checklist and the status table.

**Right after creating**

- [ ] **The new row.** The list shows the new transaction at once. Same as the List (S2) line under "Found while building the stepper".

## Recommendations we went back on

Add to this list whenever a recommendation is dropped or changed during design. These also go to the brief's section 6.

- **#2** — the intro and the offer to execute don't belong in the dialog; the create wizard should handle them.
- **#2: the wizard says your approval is the only one needed.** Dropped: the "Create and execute" item in the menu says it, and Safe's app shows no such sentence.
- **#12: "Your approval is the last one needed." under the card.** Dropped: the "Approve and execute" item in the menu says it.
- **#3** — likely out of date; see checklist.
- **#22: the message above the actions** ("This transaction is malformed and may not do what’s listed. Consider rejecting it."). Dropped: the yellow buttons say it for the whole array and the unread item says it in the list.
- **#22: "Approve stays enabled, with no message in the dialog."** Reversed: the button is yellow, so clicking it has to show the warning. The dialog now carries the warning card, as for #25.
- **#24, #25 (and #22): the "I understand…" checkbox that enabled Sign.** Removed: the warning card stays in the dialog, and the sign button is enabled without it.
- **#24: the extra sentence at execution** ("There's no code at this address yet, so executing now won't do anything."). Dropped: #23, #24 and #25 are one state, with no exception.
- **#25: the warning as a message next to the actions.** Replaced: it sits on the specific action, as for #22.
- **#42, #51: "These actions didn't execute." next to the actions.** Dropped: "Failed" on the transaction covers its actions, so nothing inside the row changes.
- **Review dialog: the hardware wallet guidance** (the "Recommended, especially with a hardware wallet…" card, the "Compare the domain hash and message hash…" line, the hash tool tip). Dropped on purpose (22 December): the hashes are shown, and the app does not tell owners how to use them.
- **Review dialog: its own list of calls, split in the browser from the signed data.** Not carried over (22 December): Safe's own app reads the batch's actions from its backend as our page does, the list sat in a collapsed section, and it does not protect the names and parameters owners read.
- **#20: the block and message when two readings of the transaction disagree.** Removed (22 December): the page shows one reading, and Safe's own app does not compare two.

**Contradictions to look through at the end**

Recommendations that contradict each other or a decision above. Not resolved here.

- **#2 and #12**: settled. Both are one wallet transaction, chosen from a menu on the button, with signing only as the other choice.
- **#13 and #32** name the same dialog differently: #13 says Approve opens the "Not eligible to vote" dialog, and #32 titles it "Not eligible to approve", which is what is built.
- **#39 and #34** pull apart: #39 stops showing an approval that no longer counts, and the audit log #34 asks to explore lists each approval in order.

## Checklist: every recommendation

DONE: 43 · Not started: 12 · In progress: 2 · Needs a check: 1

| Frame | Status | Situation | Where it stands |
|---|---|---|---|
| All | Not started | On every frame: count against the approvals needed ("1 of 3 approvals") |  |
| All | Not started | On every frame: hide the Votes pagination when all approvals fit on one page |  |
| #1 | DONE | Built but not yet sent to the Safe | Recommendation is "keep as is". |
| #2 | DONE | Your approval alone is enough | Built: the "Create transaction" menu ("Create and execute", "Create only"). |
| #3 | Needs a check | An owner approved it on chain before it was proposed | Probably out of date: written for the review dialog, which goes away. Decide if the wizard shows it or nothing does. |
| #4 | DONE | You declined the signature in your wallet | Stepper: "Rejected by wallet", "Resend to wallet". |
| #5 | DONE | Another transaction took its number while you reviewed it | Stepper: number updates silently. Recommendation changed from the original notice. |
| #6 | DONE | Your transaction was sent but no answer came back | Stepper: automatic check with a spinner, then "Continue in background". No orange state. |
| #7 | DONE | The Safe queue refused your transaction | Stepper: short error line on the failed step. |
| #8 | DONE | The Safe could not be read from the chain | Stepper: "Unable to prepare transaction" with "Retry". Frame renamed. |
| #9 | Not started | You are eligible to approve it |  |
| #10 | Not started | Proposed by a delegate so there are no approvals |  |
| #11 | Not started | You approved and waiting for others |  |
| #12 | DONE | You are eligible to approve and execute it at the same time | Built: the "Approve transaction" menu ("Approve and execute", "Approve only"). |
| #13 | Not started | Viewed by a wallet that is not an owner | A non-owner sees no buttons, so no dialog opens. Buttons and gate not built (S4, S11). |
| #14 | DONE | No wallet connected | Buttons connect a wallet, then "Checking permissions", then the dialog. Same as #32. |
| #15 | DONE | An owner approved it on chain | Recommendation is "keep as is". |
| #16 | DONE | The Safe now needs 4 approvals instead of 3 | Recommendation is "keep as is". |
| #17 | DONE | An owner who approved it was removed | Recommendation is "keep as is". |
| #18 | DONE | The details from the queue or our backend do not match its hash | Hash check fails the first step with "Unable to prepare transaction" and "Retry", as #8. Nothing is signed. Safe's own app blocks the same way. |
| #19 | DONE | The Safe and the Safe queue disagree on its version | Removed with the review dialog. Nothing goes on the page: the app already computes the hashes with the version read on chain. |
| #20 | DONE | Two readings of what it does disagree | Removed with the review dialog. Nothing goes on the page: the page shows one reading, and Safe's own app does not compare two. |
| #21 | DONE | Its hash cannot be checked | Removed with the review dialog. Nothing goes on the page. (To look through at the end: its reason relies on the hash check before signing, see #18.) |
| #22 | DONE | Part of it could not be read | Built: the incomplete action as an item in the list, yellow Approve and Sign, the warning card in the dialog, the warning icon on the row header. |
| #23 | DONE | It delegate-calls an address whose code could not be read | One state with #24 and #25. Built: the marked action, yellow Approve and Sign, the warning card in the dialog, the warning icon on the row header. |
| #24 | DONE | It delegate-calls an address with no code | One state with #23 and #25, with no exception. Built, as #23. |
| #25 | DONE | It delegate-calls a contract other than Safe's batching contracts | Built, as #23. |
| #26 | In progress | It pays a gas refund out of the Safe | Warning removed. Its details are parked in the Settings tab as a temporary fix; the proper place is not designed. |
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
| #42 | DONE | Your execution went through, but the transfer failed | Stepper finishes as normal. The row's status tag reads "Failed"; nothing inside the row changes. |
| #43 | DONE | The Safe raised its requirement before you clicked Execute | Stepper: short error line on the failed step. |
| #44 | In progress | Another owner proposed a rejection | Reject adds your approval to the queued rejection (done). How competing transactions are shown: exploration open. |
| #45 | Not started | The rejection is ready to execute |  |
| #46 | Not started | Another transaction was proposed on the same number |  |
| #47 | DONE | You sent the execution | Stepper: spinner on "Confirm transaction", standard warning after 90 seconds. |
| #48 | DONE | Another owner sent the execution | Recommendation is "keep as is". |
| #49 | Not started | Executed |  |
| #50 | DONE | Executed without the Safe queue and actions come late | Actions show the list's loading state instead of the error. |
| #51 | DONE | Executed, but the transfer failed | Same as #42. |
| #52 | DONE | Replaced by another transaction | Recommendation is "keep as is". |
| #53 | DONE | Cancelled by a rejection | Recommendation is "keep as is". |
| #54 | DONE | Deleted from the Safe queue | Recommendation is "keep as is". |
| #55 | DONE | Deleted while your page was open | Stepper: "No longer executable" on the first step. |
| #56 | DONE | Others already rejected and you are the last of three | Built: the "Reject transaction" menu. |
| #57 | DONE | Nobody rejected and yours is the only approval needed | Built: the "Reject transaction" menu. |
| #58 | DONE | The same as #56, from the rejection's own row | Built: the #12 menu on the rejection's row. |
| #59 | In progress | Its simulation is likely to fail | Mock: yellow main button, warning icon on the row, warning card in the sign dialog. |

## Scope check: replacing the review dialog (22 December)

Everything the review dialog did was checked against the proposed design. What is left:

- [x] **#20, two readings of the transaction disagree.** Dropped on purpose (22 December): the second reading exists only in the review dialog, so the page has nothing to compare, and Safe's own app does not do this.
- [x] **#26, the gas refund is not said before signing.** Accepted: it is a row in the Settings tab only.
- [x] **Out of scope: voting on a DAO proposal through a Safe multisig.** That dialog keeps today's review content, so the review component stays in the app for it.

<!-- changes:start -->
## What "proposed" changes from the app today

Every difference between the canvas pages "app today" and "proposed" that has been built, by the part of the screen it changes. The frame numbers say where to see it: they are the same on both pages, so the two frames can be opened side by side. This section is written by the generator that writes the frames: do not edit it by hand.

### Sign dialog (replaces "Review Safe transaction")

- The "Review Safe transaction" dialog is gone. Create, approve, reject and execute open one dialog built on the app's standard transaction dialog. (every frame)
- Signing a message has three steps: Prepare transaction, Sign message, Submit signature. An onchain transaction keeps the standard steps. (every frame)
- The card at the top is the Transactions row header as it is (icon, date line, status tag). A transaction being created shows "Draft" and no date, then its real status once created. (every frame)
- The wallet declines: "Rejected by wallet" on the sign step, with "Resend to wallet". (#4, #27, #40, #41)
- A declined network switch: the standard "Switch network" card, then "Rejected by wallet" on the sign step. (#28)
- The Safe queue refuses: "Rejected by Safe queue" on Submit signature, with "Retry". (#7, #30)
- The Safe cannot be read, or the hash check fails: "Unable to prepare transaction" on the first step, with "Retry". For #18 this replaces a disabled Approve. (#8, #18)
- The transaction can no longer be executed, or was deleted from the Safe queue: "No longer executable" on the first step, with "Retry". (#43, #55)
- Another transaction took the number while creating: the number updates with no message and the flow continues. (#5)
- No answer from the Safe queue: Submit signature keeps its spinner while the app checks by itself. After a while Close becomes "Continue in background". No error state and no button to re-check. (#6, #29)
- An onchain transaction not confirmed in time: the standard warning and "Resend to wallet", which first opens the app's "Your previous transaction may still succeed" dialog. (#47)
- An owner that is a contract approves with an onchain transaction instead of being refused. (#31)
- The inner action fails on chain: the dialog finishes as normal. (#42)
- Rejecting when a rejection is already queued: the dialog, titled "Reject transaction", adds your approval to that rejection. (#44)
- A warning card above the transaction, and a yellow sign button, when the transaction has an incomplete action or runs code from an external contract address. No checkbox. (#22, #23, #24, #25)
- The other review warnings are removed and nothing replaces them on the page. Two of them blocked approval, and they no longer do. (#19, #20, #21)
- When the flow finishes, the main button reads "Done" and Close is disabled, as in the standard dialog. (every frame)

### Eligibility check (new, before any dialog opens)

- With no wallet connected, Approve, Reject and New transaction connect a wallet and then check eligibility ("Checking permissions"), as voting on a proposal does. An owner goes on to the dialog. (#14)
- Someone who is not an owner gets "Not eligible to approve" with "Safe ownership: Not an owner of this Safe" and "OK". The sign dialog never opens. (#32)

### Row header

- The status tag reads "Failed", in red, when the transaction was executed but its actions failed. The app says "Executed". Nothing inside the row changes. (#42, #51)
- The icon becomes the warning icon, with a tooltip, when the transaction has an incomplete action or runs code from an external contract address. (#22, #23, #24, #25)

### Approval card

- Approve and Execute are yellow when the transaction has an incomplete action or runs code from an external contract address. (#22, #23, #24, #25)
- Approve is no longer disabled for a transaction that runs code from an address with no code, or whose code could not be read. (#23, #24)
- TEMPORARY: the Settings tab also lists what "Verify transaction details" held in the review dialog: Nonce, Safe tx gas, Base gas, Gas price, Gas token, Refund receiver, Domain hash, Message hash, Transaction hash. With a refund, a "Gas refund" line comes first: "Pays up to 0.002 ETH for gas to whoever executes." Parked there so nothing is lost; to be replaced by a proper place. (every frame with an approval card; #26 opens on it)

### Action array

- An action that could only be read in part is one more item at the end of the list: its function name if it was read, else "Unknown"; the warning icon with a tooltip; its contract. Inside, "Action is incomplete" with its sentence, above the raw bytes. "Total actions" counts it. (#22)
- An action that runs code from an external contract address has the warning icon with a tooltip and, inside it, "Runs code from an external contract address" with its sentence. One treatment, whether the address has code, has none, or its code could not be read. (#23, #24, #25)
- Actions that arrive late show the list's loading state, and the app checks again every 2 seconds, 10 times. Only then does it show today's "could not be loaded" message. (#50)

### Executed transaction summary

- "Total actions" shows a spinner with "Loading actions data" while the actions are late. (#50)

### What the app does not have today

What the frames use that a developer has to add, as far as it has been checked: the wording of the dialogs and of #22, #24, #25, #32 and #50 was compared with the app's string file. A full pass over every frame is still to do.

**Wording that is new:**

- Step labels: "Sign message", "Submit signature".
- Step states: "Rejected by Safe queue", "No longer executable".
- Create dialog: its title reads "Queue transaction". The wizard button that opens it stays "Create transaction".
- Dialog descriptions: "To queue the transaction, sign the message in your wallet." for create, and "To reject the transaction, sign the message in your wallet." with the same sentence for approve; "To approve the transaction, confirm the onchain transaction in your wallet." and the same sentence for execute and for approve and execute.
- Eligibility dialog: "Not eligible to approve", "Not eligible to reject", "Not eligible to create a transaction", each with "You don’t meet the approval requirements." (or rejection, or transaction creation). The app's existing strings with "vote" replaced.
- #22: "Action is incomplete" / "Some of this action’s data is missing, so its effects may not be what you or whoever created it intend."; in the dialog, "This transaction has an incomplete action" / "Some of an action’s data is missing, so its effects may not be what you or whoever created it intend."
- #23, #24, #25: in the dialog, "Runs code from an external contract address" / "This action runs another contract’s code as if it were the Safe’s own."; on the action, "Runs code from an external contract address" with the same sentence.

**Changes to the shared UI kit:**

- Dialog footer: a warning style for its main button (it has only the normal and the red one). Used by #22, #23, #24, #25.
- Action header: a tooltip on its warning icon, and the icon shown for an action that is named but flagged. Used by #22, #23, #24, #25.
- Action item: its alert takes the wording of the case (the frames replace "Action had issues with decoding" for #22 to #25), and can show above the decoded view, not only the raw one.
- Executed transaction summary: a loading value for "Total actions" (a spinner with "Loading actions data"). Used by #50.

**Changes to app components:**

- Transactions row header: its icon can be the warning icon and can carry a tooltip. Used by #22, #23, #24, #25.
- Safe approval card: Approve and Execute can take the warning style. Used by #22, #23, #24, #25.
- The app keeps what it read of an incomplete action, to show it as an item. Today it discards it. Used by #22.
- TEMPORARY, Safe approval card: its Settings tab takes the transaction's fields and hashes from the removed review dialog. This is a stopgap and the wrong home: the tab describes the Safe, these describe one transaction, and an executed transaction has no approval card, so it loses them. The hashes use the kit's `HashOutput` and the two addresses `AddressOutput`: short, with the full value and its copy button in the popover. Dropped on purpose, not to be carried over: the "Recommended, especially with a hardware wallet…" card, the "Compare the domain hash and message hash…" line and the hash tool tip. Used by #26 and every transaction with an approval card.

### Canvas parts

- New: `SafeTxStepperDialog` (the stepper), `SafePermissionCheckDialog` (the eligibility check), `WsListItemSummary` (the row header, shared by the row and the stepper's card).
- Changed: `SafeTxLifecycle` (the proposed page mounts it).
- Frozen copy of the app today: `SafeTxLifecycleToday` and the `SafeLc*` frames. Not to be edited by hand; they catch up from the app.
<!-- changes:end -->
