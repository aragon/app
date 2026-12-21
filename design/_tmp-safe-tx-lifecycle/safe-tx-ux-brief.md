# Safe transactions: UX brief (surfaces, flows, patterns)

Source: the 55 frame recommendations of the "Safe transaction life cycle" canvas page, inverted into the places and flows they touch. Frames are cited as #N. File paths are relative to `apps/app/src/`. Anything marked *inferred* or *unverified* is a reading, not a decision.

**Status of the recommendations.** They are not authoritative. They summarise what has been defined so far, frame by frame, and the design may depart from them. Where they contradict each other or leave something undefined, that is listed in the last section, "To look through at the end", and is not meant to be settled before designing.

## Summary

The 55 recommendations touch **12 surfaces** and **7 flows**. Roughly a third of the frames ask for no change, a third collapse into one new component (the Safe transaction stepper), and the rest are small messages that all want to sit in the same two places: under the approval card, and next to the actions. The design work is therefore mostly about those two message areas, the stepper, and one open structural question (how transactions that compete for a number are shown).

**Surfaces**

| # | Surface | Frames |
|---|---|---|
| S1 | Transactions list structure (order, grouping, what is listed) | #35, #44–#46, #50, #52–#54 |
| S2 | Row header (identifier, tag, sub-line) | #10, #35, #36, #39, #42, #50, #51 |
| S3 | Approval card (count, Votes tab) | all; #9, #10, #15–#17, #38, #39, #49 |
| S4 | Approval card buttons | #11–#14, #25, #31, #32, #37, #44 |
| S5 | Status line under the approval card | #11, #12, #33–#36, #44 |
| S6 | Simulation result | #35, #36, #39 (no recommendation, see section 6) |
| S7 | Actions area (messages above, the action list, rejection card) | #22–#25, #42, #45, #50, #51 |
| S8 | "Transaction details" section (new, collapsed, below the actions) | #5, #18–#21, #26, #34, #49 |
| S9 | Safe transaction stepper dialog (replaces "Review Safe transaction") | #4, #6–#8, #25, #27–#31, #40–#43, #47, #55 |
| S10 | Create flow: "Create transaction" page and "Create Safe transaction" dialog | #1–#8, #46 |
| S11 | Eligibility gate ("Not eligible to vote" dialog, connect wallet) | #13, #14, #32, #37 |
| S12 | Executed (history) row | #49–#53 |

**Flows**: F1 Create · F2 Approve · F3 Execute (incl. approve-and-execute) · F4 Reject and compete for a number · F5 Browse the queue · F6 Browse history · F7 View without the right to act (not an owner, no wallet). One cross-cutting situation, "it changed while you were looking", attaches to F1–F4.

**The biggest design decisions**

1. **One stepper for every Safe action** (create, approve, sign rejection, execute, approve-and-execute). Its steps, the two confirmation kinds (Safe queue vs block), and the copy per failing step. 17 frames land here.
2. **Where review happens now that the review dialog is gone.** Warnings sit by the actions, fields and hashes in "Transaction details". The unsolved part is the create flow, where the transaction is not on the Transactions page yet (#2, #3, #5).
3. **One message slot under the approval card, with a priority rule.** At least six messages want it (#10, #11, #12, #34, #35/#36, #44) and several can be true at once.
4. **Row tags must tell the truth**: add "Blocked" and "Failed", and never show "Executable" when Execute would not work (#35, #36, #39, #42, #51).
5. **How competing transactions on one number are shown** (#44–#46): slot, one object per number, or a relabelled button. Open, and it decides the list structure (S1) together with the Queue/History split (#35).
6. **Buttons stay visible; eligibility is checked on click** (#13, #14, #32), and Execute is offered to any connected wallet (#37).
7. **Fewer, stronger warnings.** Two remain (malformed, runs unknown code); three are removed (#19, #21, #23), one merged (#24), one demoted to a detail line (#26), two await Kay (#18, #20).
8. **What a finished transaction keeps**: who approved, an audit log, and whether cancelled or replaced transactions leave any trace (#34, #49, #52–#54).

---

## 1. Surfaces

### S1. Transactions list structure

**Today.** One list mixing transfers, executions and queued Safe transactions, with a type toggle (All transactions / Executions / Deposits / Withdrawals). Queued Safe transactions come first. One row expands at a time. Drawn by `modules/workspace/components/workspaceTransactionList/workspaceTransactionList.tsx` and `workspaceTransactionListContainer.tsx`. A transaction and its rejection are two separate rows.

**Changes asked**

| Change | Copy | Frames |
|---|---|---|
| Consider splitting Queue and History: queue reads next-first, history newest-first | none | #35 |
| Show transactions that compete for one number as belonging together (design open, see section 4) | none | #44, #45, #46 |
| A replaced, cancelled or deleted transaction disappears; keep | none | #52, #53, #54 |
| Refresh the list when a dialog closes after a stale-state failure | none | #43, #55 |
| When late data arrives for an executed transaction, refresh the row | none | #50 |
| Empty list after a deletion stays "No transactions found" | existing | #54 |

### S2. Row header

**Today.** Icon, account name, identifier ("NCS-12": account initials and number), date, and a tag: "Active", "Executable" or "Executed". A rejection has a red cross and the sub-line "Onchain rejection, {date}". Drawn by `workspaceTransactionListItem.tsx` (`buildExecutionDisplay`, `buildExecutionStatus`).

Verified in code: the tag is computed from the backend's approval count (`workspaceTransactionUtils.isExecutable`), which "neither drops confirmations of removed owners nor checks the nonce", while the card computes its own state. That is why the tag and the card disagree in #35, #36 and #39.

**Changes asked**

| Change | Copy | Frames |
|---|---|---|
| Tag "Blocked" instead of "Executable" when an earlier number must run first | "Blocked" | #35, #36 |
| Tag "Failed" when it was mined but its actions failed | "Failed" | #42, #51 |
| Not "Executable" when an approval no longer counts | (row reads 2 of 3) | #39 |
| Show who proposed for whom (here or on the card, undecided) | "Proposed by dmitri.eth for kofi-mensah.eth" | #10 |
| The number fills in once the data arrives | none | #50 |

### S3. Approval card

**Today.** A card with Breakdown, Votes and Details tabs. Breakdown reads "Approval not reached" and "1 of 5 members" with a mark at the requirement. Votes lists approvers with an "Approve" tag and a pagination line "x of y Confirmations". Shown only while the transaction is queued; an executed row has no card. Drawn by `modules/safe/components/safeTransactionVoting/safeTransactionVoting.tsx`, using `SafeMultisigProposalVotingBreakdownView` and `SafeMultisigVoteListView` from `plugins/safeMultisigPlugin`.

**Changes asked**

| Change | Copy | Frames |
|---|---|---|
| Count against the approvals needed, not all owners | "1 of 3 approvals" (was "1 of 5 members") | every frame; called out in #9, #16, #17 |
| Hide the Votes pagination when all approvals fit on one page | (removes "x of y Confirmations") | every frame |
| Show who proposed for whom (here or on the row) | "Proposed by dmitri.eth for kofi-mensah.eth" | #10 |
| Stop counting and showing an approval that no longer counts | none | #39 |
| No marker for on-chain approvals; keep | none | #15 |
| No note when the requirement or the owners changed; keep | "3 of 4 approvals", "2 of 3 approvals" | #16, #17, #38 |
| Review whether an executed transaction should still show who approved | none | #49 |

Note: the breakdown and vote list views are shared with Safe bodies inside proposals, so the count change may show there too (*inferred from the imports; whether that is wanted is not stated*).

### S4. Approval card buttons

**Today.** "Approve transaction" (blue), or a disabled "Approved" once you approved; "Execute Safe transaction" once approvals are in, disabled while an earlier number is pending; "Reject transaction" (red), or a disabled "Rejection signed". A connected wallet that is not an owner sees no buttons at all; a disconnected visitor sees them and is asked to connect on click. Same file as S3 (`renderActions`, `renderRejectAction`).

**Changes asked**

| Change | Copy | Frames |
|---|---|---|
| Keep the buttons for everyone; check eligibility on click (S11) | none | #13, #14, #32 |
| Offer Execute to any connected wallet once approvals are in | "Execute Safe transaction" | #37 |
| One button that approves and executes in a single wallet transaction when yours is the last approval | "Approve and execute" | #12 |
| Warning (yellow) style on Approve and Execute when the transaction runs unknown code | none | #25 (covers #24) |
| Approve stays enabled for a smart contract wallet owner; it sends an on-chain approval | none | #31 |
| Approve stays enabled for a malformed transaction | none | #22 |
| Option under exploration: Reject becomes an approval of the existing rejection | "Approve rejection (1 of 3)" | #44 |
| Disabled "Approved" stays | "Approved" | #11 |

### S5. Status line under the approval card

**Today.** Nothing sits under the card. Two orange alerts sit inside it, above the buttons: "This transaction is queued behind nonce {n}." / "It can be executed once the Safe reaches nonce {n}." and "A rejection of this transaction is queued." / "It has 1 of 3 approvals. …". Same file as S3.

**Changes asked**

| Change | Copy | Frames |
|---|---|---|
| Say how many approvals are missing and who can give them | "Waiting for 2 more approvals, from kofi-mensah.eth, lenaweber.eth, tomas-ruiz.eth or yuki-sato.eth" | #11 |
| Say when yours completes it | "Your approval is the last one needed." | #12 |
| Replace the "queued behind nonce" alert; link the transaction the Safe runs next | "NCS-12 must run first." | #35 |
| Same, with nothing to link | "Transaction 12 must run first" | #36 |
| Explore telling the viewer they approved | "You approved" | #33, #34 |
| Do not add | "You have not approved" | #34 |
| Rejection alert: replaced by whatever #44 chooses | today: "A rejection of this transaction is queued." | #44 |

The recommendations for #35 and #36 call it a "Warning" without placing it; putting it here is *inferred*.

### S6. Simulation result

**Today.** A simulation block between the card and the actions, reading "Likely to succeed" when the simulation passes. `modules/safe/components/safeTransactionSimulation/safeTransactionSimulation.tsx`. Not shown for rejections.

**Changes asked.** None written. But #35 and #36 note that it still says "Likely to succeed" on a transaction that cannot run yet, and #39 on one that would fail. See section 6.

### S7. Actions area

**Today.** The decoded actions of the transaction, with a "Download as JSON" option; "The actions of this transaction could not be loaded. Try again later." on a read error; for a rejection, an "Onchain rejection" card instead ("This transaction performs no action. Executing it uses up its Safe nonce, so any other transaction queued on that nonce can no longer be executed."). `modules/safe/components/safeExecutionDetails/safeExecutionDetails.tsx` and `modules/finance/components/transactionExecutionActions/transactionExecutionActions.tsx`. All transaction warnings live in the review dialog today (`safeTransactionReviewContent.tsx`), not here.

**Changes asked**

| Change | Copy | Frames |
|---|---|---|
| Message above the actions for a malformed transaction | "This transaction is malformed and may not do what's listed. Consider rejecting it." | #22 |
| One extra item below the readable actions for the unread rest, with its raw bytes | none | #22 |
| Message next to the actions for a delegate call to anything but Safe's batching contract | "This transaction runs code from an address that isn't Safe's batching contract. That code can do anything with the Safe, including changing its owners." | #25, #24, #23 |
| Message next to the actions when the actions failed on chain | "These actions didn't execute." | #42, #51 |
| Late actions show as loading and keep checking; no error | (removes "could not be loaded" here) | #50 |
| The rejection must say which transaction executing it cancels | none yet | #45 |
| Removed: "code could not be read" state | — | #23 |
| Removed: "holds no code" block; folded into the #25 warning | — | #24 |

### S8. "Transaction details" section (new)

**Today.** Does not exist on the page. The same content sits in the review dialog behind "Verify transaction details": Nonce, Safe tx gas, Base gas, Gas price, Gas token, Refund receiver, Domain hash, Message hash, Transaction hash, with the hash-comparison hint for hardware wallets (`safeTransactionReviewContent.tsx`). An executed row shows a separate summary above its actions: Executed by, Total actions, Transaction, Executed on (`TransactionDetailSummary`, via `safeExecutionDetails.tsx`).

**Changes asked**

| Change | Copy | Frames |
|---|---|---|
| Add the section, collapsed, below the actions, so owners review before they click Approve | "Transaction details" | #26 |
| First line when there is a gas refund; the orange warning goes | "Pays up to 0.002 ETH for gas to whoever executes." | #26 |
| Visible note when the number changed during create | "Updated: number 12 was just taken, so this is now number 13. The hashes changed." | #5 |
| Hashes computed with the version read on chain; no version message | (removes the red block) | #19 |
| No "hash could not be recomputed" warning | (removes the orange warning) | #21 |
| Hash-mismatch block: keep, reword or drop | undecided | #18 |
| "Two readings disagree" block: needed or not | undecided | #20 |
| Explore an audit log: Created (who, when), each approval ("Approved 1 of 3", who, when), then "Waiting to execute" or "Executed" | as quoted | #34, #49 |

### S9. Safe transaction stepper dialog

**Today.** Approve and execute open "Review Safe transaction" (`modules/safe/dialogs/safeTransactionDialog/safeTransactionDialog.tsx`): a custom dialog with the review content, one action button and a single red or orange line for every outcome. It is not the standard stepper. The standard one is `shared/components/transactionDialog` with steps Prepare transaction → Sign transaction (wallet) → Confirm transaction → Index onchain data, each with its own error label ("Unable to prepare transaction", "Rejected by wallet", "Confirmation failed", "Taking longer than expected") and footer actions ("Retry", "Resend to wallet", "Continue in background", "Close"). A Safe precedent for a custom stepper already exists in `modules/safe/dialogs/safeProposalTransactionDialog` (steps such as "Sign in your wallet", "Submitting confirmation to Safe", "Waiting for chain confirmation").

**Changes asked.** Replace the review dialog with the standard stepper for all Safe actions. The stepper only covers getting something into the queue or on chain.

| Step (names *inferred*) | Change | Copy | Frames |
|---|---|---|---|
| Check the Safe / the transaction | Fails here when the state changed while the dialog was open; closing refreshes the row or list | "No longer ready to execute." | #43, #55; also #16, #17, #39, #48, #52, #53 while a dialog is open |
| Check / prepare | Network cannot be reached: error on this step with Try again | "Try again" (button); today's line: "The Safe's network can't be reached right now. Try again later." | #8 |
| Switch network | Declined switch handled as elsewhere in the app | standard | #28 |
| Wallet | Declined signature or transaction shown on this line; can retry | standard ("Rejected by wallet") | #4, #27, #40 |
| Wallet | Wallet or node refuses to send | "Your wallet didn't send the execution. Nothing was spent." | #41 |
| Confirmation, off chain (create, approve, sign rejection) | Wording says the Safe queue is storing it | not written | #29 |
| Confirmation, off chain | Queue refuses a new transaction; keep the queue's own message under it | "The Safe queue didn't accept this transaction. Nothing was queued." | #7 |
| Confirmation, off chain | Queue refuses an approval | "The Safe queue didn't accept your approval. Nothing was stored." | #30 |
| Confirmation, off chain | No answer: treat like an on-chain confirmation that does not come back | not written | #6, #29 |
| Confirmation, on chain (execute, on-chain approval) | Waiting for a block; covers a sent execution | standard | #47, #31 |
| End | Mined but actions failed: stepper finishes as normal; the failure is a row state | none | #42 |
| Above the button | For unknown-code transactions: the S7 warning plus a checkbox that enables Sign; same for Execute | "I understand this runs code from an unknown address"; when the address has no code: "There's no code at this address yet, so executing now won't do anything." | #25, #24 |
| — | No message in the dialog for a malformed transaction | — | #22 |

Removed with the review dialog: its title and intro ("Review the exact Safe transaction before approving or executing it."), "Re-check", the doubled "Close" buttons (#7, #8), and the raw errors ("Safe request failed (status=500, url=…)", "Internal JSON-RPC error.").

### S10. Create flow

**Today.** A "Create transaction" page with one step, "Add actions", and a "Create transaction" button (`modules/safe/components/safeCreateTransactionWizard/`). It opens the "Create Safe transaction" dialog (`modules/safe/dialogs/safeCreateTransactionDialog/`), which shows the same review content with "Sign and create". Intro: "Review the exact Safe transaction, then sign it to queue it on the Safe for the other owners' approvals." The same dialog, retitled "Reject Safe transaction" with "Sign rejection", creates rejections.

**Changes asked**

| Change | Copy | Frames |
|---|---|---|
| Page: keep | — | #1 |
| Intro says yours is the only approval needed | not written | #2 |
| Offer to execute right after "Sign and create" | not written | #2 |
| Say when an owner already approved this exact transaction on chain | "kofi-mensah.eth already approved this transaction on chain (1 of 3)." | #3 |
| Number taken meanwhile: move to the next number and continue to the wallet; stop only if a check fails on the new transaction | see S8 | #5 |
| All failures go to the stepper (S9) | see S9 | #4, #6, #7, #8 |
| Later, once people can choose a number: show when it is taken, warn before skipping one | none yet | #46 (refers to #36) |

### S11. Eligibility gate

**Today.** On the Transactions page there is none: buttons are hidden for a connected wallet that is not an owner, and a disconnected visitor is asked to connect by `useConnectedWalletGuard`, then meets "The connected wallet is not a current Safe owner." inside the dialog. The app's standard gate is the governance permission-check dialog ("Not eligible to vote" / "You don't meet the voting requirements."), and the Safe owner check for it already exists: `plugins/safeMultisigPlugin/hooks/useSafeMultisigVotePermissionCheck` ("Safe ownership" / "Not an owner of this Safe").

**Changes asked**

| Change | Copy | Frames |
|---|---|---|
| Approve checks eligibility before any dialog | — | #32 |
| No wallet: connect first, then check | — | #14, #32 |
| Not an owner: the standard dialog, only OK; the approve dialog never opens | "Not eligible to vote", "You don't meet the voting requirements.", "Safe ownership: Not an owner of this Safe" | #13, #32 |
| Execute skips the owner check (any connected wallet) | — | #37 |

### S12. Executed (history) row

**Today.** Tag "Executed"; expands to Executed by, Total actions, Transaction, Executed on, then the actions. No approval card. A failed execution looks identical. An executed rejection shows the "Onchain rejection" card.

**Changes asked**

| Change | Copy | Frames |
|---|---|---|
| Failed: tag and message (S2, S7) | "Failed", "These actions didn't execute." | #42, #51 |
| Review what it shows: who approved is gone | none | #49 |
| Executed outside the queue: loading instead of an error, then refresh | none | #50 |
| The executed competitor or rejection is the only record; the loser disappears; keep | none | #52, #53 |

---

## 2. Flows

### F1. Create (S10 → S9 → S1)

1. On "Create transaction", add actions; click "Create transaction". — #1
2. Simulate or skip (today's step; unchanged).
3. Stepper prepares the transaction on the next free number. — #8 (network unreachable), #5 (number taken: move on silently, note in details), #3 (an on-chain approval already exists)
4. Switch network if needed. — #28 (declined)
5. Sign in the wallet. — #4 (declined)
6. The Safe queue stores it (off-chain confirmation). — #6 (no answer), #7 (refused)
7. Done; the row appears in the queue. — #2 (one approval is enough: say so, and offer to execute now)

Later extension: choosing the number at step 1 or 3. — #46, #36

### F2. Approve (S3/S4/S5 → S11 → S9 → row refresh)

1. Open the row; read the actions (S7), the details (S8), the card. — #9 reference; #10 (proposed by a delegate), #15 (on-chain approval), #16, #17 (requirement or owners changed); review warnings #22, #25 (with #23, #24), #26; removed or open: #18–#21
2. Click "Approve transaction". — #13, #14, #32 (eligibility gate); #25 (yellow button)
3. Stepper checks the transaction is still there and unchanged. — #55 (deleted), plus #43's list
4. Switch network. — #28
5. Sign. — #27 (declined); #25 (checkbox first); #31 (contract wallet: an on-chain approval, so this is a wallet transaction)
6. The Safe queue stores the approval. — #29 (no answer), #30 (refused); #31 waits for a block instead
7. Row refreshes: "Approved" button and the waiting line. — #11

### F3. Execute (S4/S5 → S9 → S2/S7)

1. Row tagged Executable; click "Execute Safe transaction". — #33 reference; #34 (you did not approve), #38 (requirement lowered), #37 (not an owner: still offered); #35, #36 (Blocked: cannot start); #39 (should not be Executable); #48 (someone else already sent it: not visible)
1a. Variant: yours is the last approval → "Approve and execute" in one transaction. — #12
2. Stepper checks the Safe. — #43 ("No longer ready to execute."), with #16, #17, #39, #48, #52, #53, #55
3. Switch network. — #28
4. Send from the wallet. — #40 (declined), #41 (wallet refuses); #25 (warning and checkbox, incl. the "no code yet" line)
5. Wait for a block. — #47
6. Stepper finishes; the row becomes Executed or Failed. — #42, #49, #51

### F4. Reject and compete for a number (S4 → S10 dialog → S9; S1/S5)

1. Click "Reject transaction" on a queued transaction. — #44 (a rejection already exists: today the app wrongly tries to create it again)
2. Stepper: sign the rejection, the Safe queue stores it. — same failures as F2 (#27–#30)
3. The rejection is queued on the same number and collects approvals. — #44 (how the pair is shown)
4. Execute the rejection. — #45 (must show what it cancels)
5. The rejected transaction disappears; the rejection stays as the record. — #53

Same structure with an ordinary competitor instead of a rejection: #46 → #52.

### F5. Browse the queue (S1, S2, S5)

Scan the rows and their tags, in the order the Safe will run them.
- Tags: Active, Executable, Blocked — #9, #33, #35, #36
- Order and Queue/History split — #35
- Competing rows — #44, #45, #46
- Things that vanish — #52, #53, #54
- Not visible by design — #48

### F6. Browse history (S12, S8)

Open an executed row: summary, actions, details. — #49 (what is kept), #50 (data arrives late), #51 (Failed), #52, #53 (only the winner is listed)

### F7. View without the right to act (S4, S11)

- No wallet: sees the buttons; a click connects, then checks. — #14
- Connected, not an owner, transaction awaiting approvals: sees the buttons; Approve opens "Not eligible to vote". — #13, #32
- Connected, not an owner, approvals in: can execute. — #37
- Owner through a smart contract wallet: can approve, on chain. — #31

### Cross-cutting: it changed while you were looking

Attaches to the check step of F1–F4. One behaviour for all: the stepper fails on the check step, and closing refreshes. — #5 (create: no stop, just a note), #43, #55, and through #43's list #16, #17, #39, #48, #52, #53. "You are removed as an owner" has no frame.

---

## 3. Patterns

| Pattern | Frames |
|---|---|
| **Keep as is** (often "like Safe{Wallet}") | #1, #9, #15, #16, #17, #33, #38, #48, #52, #53, #54 |
| **Stepper error on the step that failed**, with retry | #4, #6, #7, #8, #27, #28, #29, #30, #40, #41, #43, #55 |
| **Two confirmation kinds, one visual pattern** (Safe queue vs block) | #6, #29, #30, #31, #47 |
| **Fail on the check step, refresh on close** | #43, #55 (and #16, #17, #39, #48, #52, #53 when a dialog is open) |
| **Disappears to keep the queue clean** | #52, #53, #54 |
| **Remove a warning or block the owner cannot act on** | #19, #21, #23, #26 |
| **Merge states** | #24 → #25, #23 → #25, #36 → #35, #51 → #42 |
| **Move the message from the dialog to where the thing is shown** | #22, #25, #26, #42, #51 |
| **Warn but never block** (Approve stays enabled) | #22, #25, #26, #31 |
| **Say what is needed next, under the card** | #11, #12, #35, #36 |
| **Show the current truth, not the reason it changed** | #16, #17, #38, #39 |
| **Fewer wallet steps** | #2, #12 |
| **Buttons visible, check on click** | #13, #14, #32, #37 |
| **Reuse what the app already has** | #27, #28, #32, #40, #47 |
| **Explore / review / ask** | #18, #20, #34, #35 (split), #44, #45, #46, #49 |
| **Engineering-only** | #19 (version source), #22 (four-level limit), #23 (skip the code read), #39 (drop the approval), #50 (keep checking) |

### Row states after the changes

| Tag | When | Frames |
|---|---|---|
| Active | Awaiting approvals (name unchanged; not reviewed) | #9–#17, #39 |
| Executable | Approvals in and it is the next number | #33, #34, #37, #38, #48 |
| Blocked | Approvals in, an earlier number must run first | #35, #36 |
| Executed | Mined, actions ran | #49, #50, #52, #53 |
| Failed | Mined, actions failed | #42, #51 |
| (no row) | Draft; replaced; cancelled; deleted | #1–#8, #52–#55 |
| (no state of its own) | Execution sent, not yet in a block | #47, #48 |

A rejection row carries the same tags plus its red cross and "Onchain rejection" sub-line (#44, #45, #53).

### Inline messages and their copy

| Where | Copy | Frames |
|---|---|---|
| Row or card | "Proposed by dmitri.eth for kofi-mensah.eth" | #10 |
| Card | "1 of 3 approvals" | all |
| Under the card | "Waiting for 2 more approvals, from kofi-mensah.eth, lenaweber.eth, tomas-ruiz.eth or yuki-sato.eth" | #11 |
| Under the card | "Your approval is the last one needed." | #12 |
| Under the card (*inferred*) | "NCS-12 must run first." (linked) | #35 |
| Under the card (*inferred*) | "Transaction 12 must run first" | #36 |
| Under the card (explore) | "You approved" | #33, #34 |
| Above the actions | "This transaction is malformed and may not do what's listed. Consider rejecting it." | #22 |
| Next to the actions, and in the stepper | "This transaction runs code from an address that isn't Safe's batching contract. That code can do anything with the Safe, including changing its owners." | #25 |
| Stepper, checkbox | "I understand this runs code from an unknown address" | #25 |
| Stepper, execute | "There's no code at this address yet, so executing now won't do anything." | #25 (#24) |
| Next to the actions | "These actions didn't execute." | #42, #51 |
| Transaction details | "Pays up to 0.002 ETH for gas to whoever executes." | #26 |
| Transaction details | "Updated: number 12 was just taken, so this is now number 13. The hashes changed." | #5 |
| Create dialog | "kofi-mensah.eth already approved this transaction on chain (1 of 3)." | #3 |
| Stepper | "The Safe queue didn't accept this transaction. Nothing was queued." | #7 |
| Stepper | "The Safe queue didn't accept your approval. Nothing was stored." | #30 |
| Stepper | "Your wallet didn't send the execution. Nothing was spent." | #41 |
| Stepper | "No longer ready to execute." | #43 |
| Eligibility dialog | "Not eligible to vote" / "You don't meet the voting requirements." / "Safe ownership: Not an owner of this Safe" | #13, #32 |
| Buttons | "Approve and execute"; "Approve rejection (1 of 3)" (option) | #12; #44 |

---

## 4. Open questions and explorations

**Ask Kay**
- Is the hash-mismatch block excessive? If it stays, only the wording changes. — #18
- Is the "two readings disagree" block needed? — #20

**Competing for one number** — #44, #45, #46
- Options: slots (Kay's idea: the transaction and its rejection sit together in one "Number 12" slot), one object per number (the rejection lives inside the transaction's row), relabel Reject as "Approve rejection (1 of 3)", or today's two rows plus an alert.
- The choice must show that executing a rejection cancels the other transaction (#45) and must work when the competitor is an ordinary transaction (#46).
- Follow-on: letting people choose a number; showing a taken number and warning before skipping one (#46, #36).

**List structure**
- Split Queue and History? — #35

**What the viewer knows about approvals**
- Show "You approved" on #33 rather than "You have not approved" on #34? — #34
- An audit log in the transaction details (Created, each approval, Waiting to execute / Executed)? — #34, #49
- What should an executed transaction show, given the approval card is gone? — #49

**Placement not decided**
- "Proposed by …" on the row or on the card. — #10

**Copy not written**
- Create intro when one approval is enough, and the offer to execute. — #2
- Off-chain confirmation wording, and its "no answer" state. — #6, #29
- Check-step messages other than "No longer ready to execute." (deleted, already executed, number used). — #43, #55
- What the rejection says it cancels. — #45

**Engineering follow-ups to confirm**
- Raise or remove the four-level nesting limit. — #22
- Skip the code read for Safe's batching contract. — #23
- Compute hashes with the on-chain version. — #19
- Stop counting a contract owner's approval that no longer verifies. — #39

**Out of scope, noted**
- A better Safe-inside-a-Safe experience. — #39
- "You are removed as an owner" while a dialog is open has no frame. — #43

---

## 5. Coverage: every frame

| # | Scenario | Surface(s) | Flow | Change |
|---|---|---|---|---|
| 1 | Built, not yet sent | S10 | F1 | no change |
| 2 | Your approval alone is enough | S10, S9 | F1 | intro copy; offer execute |
| 3 | Approved on chain before proposed | S10 | F1 | one line |
| 4 | Declined signature (create) | S9 | F1 | stepper, wallet step |
| 5 | Number taken while reviewing | S10, S8 | F1 | continue; note in details |
| 6 | Create sent, no answer | S9 | F1 | stepper, off-chain confirmation |
| 7 | Queue refused the transaction | S9 | F1 | stepper error copy |
| 8 | Network unreachable | S9 | F1 | stepper, first step, Try again |
| 9 | Eligible to approve | S3 | F2 | count only |
| 10 | Proposed by a delegate | S2 or S3 | F2, F5 | "Proposed by" line |
| 11 | You approved, waiting | S5 | F2 | waiting line |
| 12 | Yours is the last approval | S4, S5, S9 | F3 | "Approve and execute"; line |
| 13 | Not an owner (awaiting approvals) | S4, S11 | F7 | keep buttons; gate |
| 14 | No wallet | S4, S11 | F7 | connect, then gate |
| 15 | Approved on chain | S3 | F2 | no change |
| 16 | Requirement raised to 4 | S3 | F2 | count only |
| 17 | Approving owner removed | S3 | F2 | count only |
| 18 | Details do not match hash | S8 (or S9) | F2 | open: ask Kay |
| 19 | Version disagreement | S8 | F2 | remove block; engineering |
| 20 | Two readings disagree | S7/S8 | F2 | open: ask Kay |
| 21 | Hash cannot be checked | S8 | F2 | remove warning |
| 22 | Part could not be read | S7, S4 | F2 | message; raw-bytes item |
| 23 | Delegate call, code unreadable | S7 | F2 | state removed → #25 |
| 24 | Delegate call, no code | S7, S9 | F2, F3 | merged into #25 |
| 25 | Delegate call, unknown contract | S7, S4, S9 | F2, F3 | warning; yellow buttons; checkbox |
| 26 | Gas refund | S8 | F2 | new section; refund line |
| 27 | Declined approval | S9 | F2 | stepper, wallet step |
| 28 | Declined network switch | S9 | F1–F4 | stepper, switch step |
| 29 | Approval sent, no answer | S9 | F2 | stepper, off-chain confirmation |
| 30 | Queue refused the approval | S9 | F2 | stepper error copy |
| 31 | Contract wallet owner | S4, S9 | F2, F7 | approve on chain |
| 32 | Connected a non-owner | S11, S4 | F7 | gate before any dialog |
| 33 | Eligible to execute | S4, S5 | F3 | no change (explore "You approved") |
| 34 | Others approved, you execute | S5, S8 | F3 | explore: "You approved", audit log |
| 35 | Waiting behind an earlier number | S2, S5, S1 | F3, F5 | "Blocked"; message; split to consider |
| 36 | Earlier number does not exist | S2, S5 | F3, F5 | as #35, no link |
| 37 | Approved, viewer not an owner | S4, S11 | F3, F7 | Execute for any wallet |
| 38 | Requirement lowered to 2 | S3 | F3 | no change |
| 39 | Contract owner's approval stopped counting | S3, S2 | F3 | drop the approval; not Executable |
| 40 | Declined execution | S9 | F3 | stepper, wallet step |
| 41 | Wallet refused to send | S9 | F3 | stepper error copy |
| 42 | Executed, actions failed (your execution) | S9, S2, S7 | F3 | stepper ends normally; "Failed"; message |
| 43 | Requirement raised before Execute | S9, S1 | F3 | check-step failure; refresh on close |
| 44 | Rejection proposed | S1, S4, S5 | F4, F5 | open: exploration |
| 45 | Rejection ready to execute | S1, S7 | F4 | open: part of #44 |
| 46 | Another transaction on the same number | S1, S10 | F4, F5, F1 | open: part of #44 |
| 47 | You sent the execution | S9 | F3 | stepper, on-chain confirmation |
| 48 | Another owner sent the execution | — | F3, F5 | no change |
| 49 | Executed | S12, S8 | F6 | open: review |
| 50 | Executed outside the queue | S7, S2, S12 | F6 | loading; refresh row |
| 51 | Executed, actions failed | S2, S7, S12 | F6 | "Failed"; message |
| 52 | Replaced | S1 | F4, F6 | no change |
| 53 | Cancelled by a rejection | S1 | F4, F6 | no change |
| 54 | Deleted from the queue | S1 | F5 | no change |
| 55 | Deleted while the page was open | S9, S1 | F2, F3 | check-step failure; refresh on close |

Global (every frame): approval count "1 of 3 approvals" and hiding the Votes pagination — S3.

---

## 6. To look through at the end

Contradictions, gaps and undefined behaviour found across the recommendations. A checklist for the end of the design work, not a list of blockers.

**Against the product direction**

1. **#25 puts a warning and a checkbox in the stepper**, while the direction says dialogs are sign/transaction only and warnings live on the page. #22, a comparable risk, explicitly gets "no message in the dialog". Either #25 is the one sanctioned exception, or the acknowledgement moves to the page. Needs a decision.
2. **#3 and #2 put content in the "Create Safe transaction" dialog** (an already-approved line; an intro; an offer to execute). If that dialog becomes a plain stepper, they have no home.
3. **The create flow has no page-level review surface.** #5 places its note "next to the transaction details", and #26 defines that section on the Transactions page, where a draft does not exist yet. Today the create dialog is the only place the draft's fields, hashes and warnings are shown. Where the review of a draft happens after the review dialog goes is not covered by any frame.
4. **#5 says "stop only if a check fails"**, but the checks it refers to belonged to the review dialog. Which checks survive, and where their failure shows, is undefined.

**Recommendations that lean on each other**

5. **#19 and #21 justify removal by pointing at checks that are themselves undecided or need a new home.** #19 says a wrong version "can only" lead to #21 or #18, yet #21 is removed and #18 is open. #21 says "the hash is still checked before anything is signed", so the stepper's prepare step needs a failure state for it. Today's line is "The transaction fields do not match the Safe transaction hash."; no frame gives the new copy.
6. **#31's three rare checks** (wallet provider unavailable, invalid threshold, no owner wallet on the Safe's network) are mentioned in its NOW and get no recommendation; they presumably fall to the stepper's first step (*inferred*).
7. **#39 hides an approval that no longer counts; the audit log (#34, #49) would list approvals in order.** The log needs a rule for approvals that were given and later dropped (#17, #39). #16, #17 and #38 also choose not to explain changes, which an audit log would start to explain.
8. **#52–#54 make losers disappear; #49 worries the record of an executed transaction is too thin; #44's slot idea groups competitors.** If slots are chosen, whether a consumed slot still shows the loser is undecided, and it would contradict "keep as is".

**One surface, too many messages**

9. **Under the approval card (S5).** Candidates: #10 "Proposed by", #11 "Waiting for 2 more", #12 "last one needed", #34 "You approved", #35/#36 "must run first", #44's rejection notice. Several hold at once and no frame covers the combinations: last approval needed while blocked (#12 + #35), a rejection queued on a blocked transaction (#44 + #35), proposed by a delegate and waiting (#10 + #11). A priority or stacking rule is needed. #11's list of names also has no rule for a Safe with many owners.
10. **Next to the actions (S7).** Malformed (#22) and unknown code (#25) can both be true; after execution "These actions didn't execute." (#42) joins them. Order and whether the pre-execution warnings remain on a Failed row are not stated.

**Behaviour not specified**

11. **"Approve and execute" (#12).** Not said: whether plain Approve stays next to it; what happens when the transaction is Blocked (#35), needs the #25 checkbox, or the owner is a contract wallet (#31). It is an on-chain transaction, so it confirms like execute, not like approve. For a one-approval Safe, #2 offers "execute right after" as a second step while #12 merges the two; the two answers to the same problem differ.
12. **Non-owner buttons.** #13 says "keep the buttons" and specifies only Approve. Reject for a non-owner is not specified (*presumably the same gate*). With #37 a non-owner sees Approve (leads to "Not eligible") and Execute (works) on different rows, and the gate dialog is titled "Not eligible to vote", which reads oddly for a transaction. The "New transaction" button also disappears for non-owners (#13, #37 NOW) and no recommendation addresses it; it is gated by a permission in `useWorkspaceCreateTransactionAction`.
13. **Execution sent but not mined.** #47 is covered only while the stepper is open. If they close it ("Continue in background" in the standard stepper), the row still looks Executable, as #48 accepts for someone else's execution. Whether your own pending execution should mark the row is not addressed.
14. **#42: "the stepper finishes as normal".** The standard stepper ends on a success state, so the dialog would report success for a transaction whose row then says Failed. The end-state wording needs care. Today the app shows the same sentence for this case and for a revert that used nothing up; the stepper must keep those apart (revert = stepper error, inner failure = row state).
15. **Stale-state messages.** #43 gives one line, "No longer ready to execute.", and applies the pattern to a deleted transaction (#55), an already executed one (#48) and a used number (#52, #53). After closing, the row is simply gone or changed. Without a specific line in the stepper the owner never learns why. Today's strings exist: "This Safe transaction has already been executed.", "Another transaction already used this Safe nonce, so this one can no longer be executed.", "This Safe transaction is no longer available from the service."
16. **Off-chain "no answer" (#6, #29).** "Treat it like an on-chain one" inherits standard copy that does not fit: "Check the transaction in your wallet. If it is still pending, you can speed it up or cancel it…" and "Resend to wallet". Today's "Re-check" behaviour (read the queue again) is what the off-chain case needs; #29 also notes that today nothing says to approve again when the re-check finds nothing.
17. **The standard stepper has an "Index onchain data" step.** Whether Safe actions show it, or the row keeps refreshing silently as it does today, is not said.
18. **Simulation (S6).** "Likely to succeed" stays on Blocked rows (#35, #36) and on #39. No recommendation; it contradicts the new "Blocked" tag sitting above it.
19. **#35's link target** is "the transaction the Safe runs next (not the one directly in front)". When several transactions compete for that number (#46) there is no single target.
20. **#44's bug.** After "Reject transaction" on a transaction that already has a rejection, the app tries to create the same rejection again and the dialog stalls. Only one of the four explored options ("Approve rejection") names a fix; whichever design wins must cover it.
21. **Copy accuracy, to check.** #25's execute line says executing "won't do anything", while #24 states it would use up the number. #26's "Pays up to 0.002 ETH" assumes ETH; the transaction has a gas token field (*inferred from the fields listed in the review content*).
22. **Tag source.** "Blocked" (#35, #36) and "not Executable" (#39) need the row tag and the card to use the same rule; today they do not (see S2). Until then the tag cannot follow the recommendations.

**Scenarios with no home**

- Successes have no frames (by design of the canvas), so the stepper's success end-states for create, approve, sign rejection and execute have no recommended copy. Today's: "Your approval was added to the Safe transaction.", "Safe transaction executed successfully.", "Safe transaction created. …".
- Approving or executing a **rejection** as its own flow: only #45 touches it.
- "You are removed as an owner while a dialog is open": no frame (#43).
- The global count change has no frame of its own; it is a note on every frame.

**Recommendations we went back on during design**

Tracked in `safe-tx-wip.md`, which also holds the checklist of all 55 recommendations.

- **#2**: the intro and the offer to execute move out of the dialog, to the create wizard.
- **#3**: likely out of date, because it was written for the review dialog.

**Not verified**

- Claims about what Safe{Wallet} does (#31, #37, #38, #52–#54, #19) are taken from the notes.
- The three prototype files were not opened; "today" is taken from the app code, the copy file (`assets/locales/en.json`) and the frame notes.
- Stepper step names in S9 are mine; only "the step that checks the Safe / the transaction", "the wallet step" and "waiting for confirmation" appear in the recommendations.
