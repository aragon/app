# Safe transaction life cycle: all recommendations

Merged from the notes under the 55 frames of the "Safe transaction life cycle" page of the Aragon App prototypes canvas, in frame order. The text is as written on the canvas; "Same as #N" points to another frame in this list.

These recommendations are not authoritative. They summarise what has been defined so far, and some contradict each other; those are listed at the end of the UX brief.

## On every frame

- The approval card counts against all 5 owners ("1 of 5 members"), so only the mark on its bar shows the 3 needed. Count against the 3 needed instead ("1 of 3 approvals").
- Under the Votes tab's list, the pagination "x of y Confirmations" with a full bar looks like an approval count. Hide it when every approval fits on one page.

## By frame

### #1 Built but not yet sent to the Safe — DRAFT

Keep as is.

### #2 Your approval alone is enough — DRAFT

- In the "Create Safe transaction" dialog's intro, say your approval is the only one needed.
- Offer to execute right after "Sign and create".

### #3 An owner approved it on chain before it was proposed — HASH_APPROVED_ONCHAIN

- In the "Create Safe transaction" dialog, show "kofi-mensah.eth already approved this transaction on chain (1 of 3)."

### #4 You declined the signature in your wallet — DRAFT

Same as #27.

### #5 Another transaction took its number while you reviewed it — DRAFT

Update the number and continue to the wallet, with no message, like Safe{Wallet}.

### #6 Your transaction was sent but no answer came back — DRAFT

Same as #29.

### #7 The Safe queue refused your transaction — DRAFT

Same as #30, with this error message in the stepper:
   "The Safe queue didn’t accept this transaction. Nothing was queued."
Keep the queue’s own message under it.

### #8 The Safe could not be read from the chain — DRAFT

Same as #30: show the error on its step in the stepper, with Try again, so you don’t have to start again from Create transaction.

### #9 You are eligible to approve it — AWAITING_CONFIRMATIONS

Keep as is, apart from the approval card's count (see the note at the top of this page).

### #10 Proposed by a delegate so there are no approvals — AWAITING_CONFIRMATIONS

- On the row or the approval card, show "Proposed by dmitri.eth for kofi-mensah.eth". The Safe queue reports both.

### #11 You approved and waiting for others — AWAITING_CONFIRMATIONS

- Under the approval card, say how many more are needed and who can give them:
  "Waiting for 2 more approvals, from kofi-mensah.eth, lenaweber.eth, tomas-ruiz.eth or yuki-sato.eth"

### #12 You are eligible to approve and execute it at the same time — AWAITING_CONFIRMATIONS

- Offer "Approve and execute" as one wallet transaction, instead of approving and then executing separately. The Safe counts the owner who executes as approving.
- Under the approval card: "Your approval is the last one needed."

### #13 Viewed by a wallet that is not an owner — AWAITING_CONFIRMATIONS

Same as #32: keep the buttons, and Approve opens the "Not eligible to vote" dialog.

### #14 No wallet connected — AWAITING_CONFIRMATIONS

Same as #32: keep the buttons, and Approve connects a wallet first, then checks it.

### #15 An owner approved it on chain — AWAITING_CONFIRMATIONS

Keep as is: an approval made on chain counts exactly like a signed one.

### #16 The Safe now needs 4 approvals instead of 3 — AWAITING_CONFIRMATIONS

Keep as is, apart from the approval card's count (see the note at the top of this page):
"3 of 4 approvals" already says one more is needed. The change is rare and harmless,
and naming its reason would need the Safe's history for little gain.

### #17 An owner who approved it was removed — AWAITING_CONFIRMATIONS

Keep as is, apart from the approval card's count (see the note at the top of this page):
"2 of 3 approvals" already says one more is needed. The change is rare and harmless,
and naming its reason would need the Safe's history for little gain.

### #18 The details from the queue or our backend do not match its hash — AWAITING_CONFIRMATIONS

- Keep the check: nothing is signed when the fields do not match the hash. Safe's own app does the same.
- Show it as a failed first step, "Unable to prepare transaction" with "Retry". Same as #8.

### #19 The Safe and the Safe queue disagree on its version — AWAITING_CONFIRMATIONS

- Remove the block and the red message.
- Compute the hashes with the version read on chain, and ignore the Safe queue’s version.

### #20 Two readings of what it does disagree — AWAITING_CONFIRMATIONS

- Remove the block and the red message. Nothing goes on the page: the page shows one reading of the actions, and Safe's own app does not compare two.

### #21 Its hash cannot be checked — AWAITING_CONFIRMATIONS

- Remove the orange warning. The hash is still checked before anything is signed, so nothing is lost.

### #22 Part of it could not be read — AWAITING_CONFIRMATIONS

- Below the readable actions, one item for the rest: its function name if the first four bytes of its data were read, else "Unknown"; the warning icon; its contract's name and address.
- Inside it: "Action is incomplete" / "Some of this action’s data is missing, so its effects may not be what you or whoever created it intend.", above the raw bytes.
- Total actions counts it.
- Approve and Execute: yellow warning style instead of blue.
- Sign dialog: a warning card, "This transaction has an incomplete action", and a yellow Sign button. Same pattern as #25.
- Row header: the warning icon in place of the transaction icon.
- Both warning icons say why on hover.
- No message above the actions.
- Engineering: raise or remove the four-level limit, so a well-formed bundle is never reported as malformed.

### #23 It delegate-calls an address whose code could not be read — AWAITING_CONFIRMATIONS

Same as #25: one state.
- Engineering: skip the code read for Safe’s batching contract, which the app already knows, so ordinary bundles never get the warning.

### #24 It delegate-calls an address with no code — AWAITING_CONFIRMATIONS

Same as #25: one state. Nothing is blocked and nothing differs.

### #25 It delegate-calls a contract other than Safe's batching contracts — AWAITING_CONFIRMATIONS

One state for #23, #24 and #25: any action that runs code from an address that isn't Safe's batching contract, whether the address has code, has none, or its code couldn't be read. Marked the way #22 is.
- The action: the warning icon, with the tooltip "Runs code from an external contract address". Inside it, an alert with that title and "This action runs another contract's code as if it were the Safe's own."
- Approve and Execute: yellow warning style instead of blue.
- Sign dialog: a warning card, "Runs code from an external contract address" with the same sentence, and a yellow Sign button. No checkbox.
- Row header: the warning icon in place of the transaction icon, with the card's title as its tooltip.

### #26 It pays a gas refund out of the Safe — AWAITING_CONFIRMATIONS

- Remove the orange warning.
- For now, the approval card's Settings tab lists what "Verify transaction details" held in the review dialog: Nonce, Safe tx gas, Base gas, Gas price, Gas token, Refund receiver, Domain hash, Message hash, Transaction hash.
- If there is a refund, a "Gas refund" line comes first: "Pays up to 0.002 ETH for gas to whoever executes."
- Engineering: this is temporary. The Settings tab is not the right home; it keeps the information available until a proper place is designed.

### #27 You declined the approval in your wallet — AWAITING_CONFIRMATIONS

Handle this in the standard transaction dialog stepper we will build for Safe transactions, the same way as every other wallet rejection in the app.

### #28 You declined the switch to the Safe's network — AWAITING_CONFIRMATIONS

Same as #27: in the Safe transaction stepper, handle a declined network switch the way the app does for other transactions.

### #29 Your approval was sent but no answer came back — AWAITING_CONFIRMATIONS

• The app checks by itself whether the Safe queue holds your signature, and the last step keeps its spinner meanwhile. No message and no button.
• If that takes long, Close becomes "Continue in background", as in the standard transaction dialog, and the app keeps checking.

### #30 The Safe queue refused your approval — AWAITING_CONFIRMATIONS

Same design pattern as #29, with an error message in the stepper:
   "The Safe queue didn't accept your approval. Nothing was stored."

### #31 Your owner wallet is a smart contract, and this Safe's version doesn't accept its signatures — AWAITING_CONFIRMATION

Let smart contract wallet owners approve on chain, as Safe{Wallet} does. Approve stays enabled and sends an on-chain approval instead of a signature, then follows the on-chain confirmation pattern (#29).

### #32 You connected a wallet that is not an owner — AWAITING_CONFIRMATIONS

Do exactly what token voting and the Aragon multisig do: check eligibility on Approve, before any dialog.
- No wallet connected: Approve connects one first, then checks it.
- Not an owner: the standard "Not eligible" dialog, titled "Not eligible to approve", with "You don’t meet the approval requirements.", listing "Safe ownership: Not an owner of this Safe". Only OK. The approve dialog never opens.
The Safe owner check already exists and is used for Safe bodies in proposals; the Transactions page just doesn’t use it yet.

### #33 You are eligible to execute it — AWAITING_EXECUTION

Keep as is.

### #34 Others approved it and you are eligible to execute it — AWAITING_EXECUTION

Don’t add "You have not approved" here. Explore instead whether #33 should show "You approved", which is the more useful thing to know.
Also explore an audit log like Safe{Wallet}’s, in the transaction details: a timeline of Created (by whom, when), each approval in order ("Approved 1 of 3", who, when), then "Waiting to execute" or "Executed". It answers who approved without opening the Votes tab, and could cover both.

### #35 Approved, but waiting behind an earlier transaction — AWAITING_EXECUTION

- Tag the row "Blocked", not Executable.
- Warning: "NCS-12 must run first.", linking the transaction the Safe runs next (not the one directly in front).
- Consider splitting Queue and History: the queue reads next-first, history newest-first.

### #36 Approved, but the transaction before it does not exist — AWAITING_EXECUTION

- Same as #35, with nothing to link: "Transaction 12 must run first" but no link

### #37 Approved, and viewed by a wallet that is not an owner — AWAITING_EXECUTION

Offer Execute Safe transaction to any connected wallet once the approvals are in, as Safe{Wallet} does.

### #38 The Safe now needs 2 approvals instead of 3 — AWAITING_EXECUTION

Keep as is. The card shows the current requirement, the one that counts, as Safe{Wallet} does.

### #39 Ops Safe changed its own owners, so its approval no longer counts — AWAITING_EXECUTION

Treat it like an approval from an owner who left: stop counting and showing Ops Safe’s approval, so the row reads 2 of 3 and isn’t Executable.
A better Safe-inside-a-Safe experience (like the SPP flow) is a separate feature, not this frame.

### #40 You declined the execution in your wallet — AWAITING_EXECUTION

Same as #27: in the Safe transaction stepper, the wallet step shows the rejection on its line, and Execute can be tried again.

### #41 Your wallet refused to send the execution — AWAITING_EXECUTION

Same design pattern as #30, with this error message in the stepper:
   "Your wallet didn’t send the execution. Nothing was spent."

### #42 Your execution went through, but the transfer failed — FAILED

- Execute dialog: the stepper finishes as normal.
- Transaction row: the status tag reads "Failed", in red. Nothing inside the row changes.

### #43 The Safe raised its requirement before you clicked Execute — AWAITING_CONFIRMATIONS

- Stepper: show the failure on the step that checks the Safe, "No longer ready to execute."
- On close: refresh the transaction, which then shows its current state (here 3 of 4, as in #16).
- Same when any of these happens while a dialog is open:
  - the requirement rises (#16) or an approving owner is removed (#17)
  - an approval stops counting (#39)
  - another owner executes it (#48)
  - another transaction takes its number (#52, #53)
  - it is deleted (#55)
  - you are removed as an owner (no frame yet; the row then looks like #13)

### #44 Another owner proposed a rejection — AWAITING_CONFIRMATIONS

• When a rejection is already queued, Reject transaction adds your approval to it. It no longer tries to create a second one.
  This may become irrelevant, depending on the exploration below.
Explore how to show transactions that compete for the same number:
• Slots (Kay’s idea): the transfer and its rejection sit together in one "Number 12" slot, so it’s clear only one can run.
• One object per number: the rejection lives inside the transfer’s row as the competing option, not as a separate transaction.
• Today: a separate rejection row plus the orange "A rejection of this transaction is queued." alert.

### #45 The rejection is ready to execute — AWAITING_EXECUTION

Part of #44’s exploration. The chosen design must also show that executing the rejection cancels the transaction it rejects.

### #46 Another transaction was proposed on the same number — AWAITING_CONFIRMATIONS

Part of #44’s exploration. The chosen design must also work when the competitor is another ordinary transaction, not a rejection.
This becomes common once we let people choose a number. The create flow should then show when a number is already taken, and warn before skipping one (#36).

### #47 You sent the execution — EXECUTION_PENDING

Same as #27: the standard transaction stepper we will build for Safe transactions, whose "waiting for confirmation" step covers this (on chain, #29).

### #48 Another owner sent the execution — EXECUTION_PENDING

Keep as is. The app can’t see kofi-mensah.eth’s execution until it lands. If you execute too, #43’s pattern covers it.

### #49 Executed — SUCCESS

Review what an executed transaction shows. Who approved it is gone (no approval card, no audit log), and some owners may want it.

### #50 Executed without the Safe queue and actions come late — SUCCESS

- Until the actions arrive, show them as loading and check again every 2 seconds, 10 times, as while they decode.
- If they still have not arrived, show today's message.
- When they arrive, refresh the row too, so the number fills in.

### #51 Executed, but the transfer failed — FAILED

Same as #42: the status tag reads "Failed", in red. Nothing inside the row changes.

### #52 Replaced by another transaction — CANCELLED

Keep as is, like Safe{Wallet}: a replaced transaction disappears, which keeps the queue clean.

### #53 Cancelled by a rejection — CANCELLED

Keep as is, like Safe{Wallet}: the rejection stays as the record, and the transaction it rejected disappears, which keeps the queue clean.

### #54 Deleted from the Safe queue — REMOVED_FROM_SERVICE

Keep as is, like Safe{Wallet}: a deleted transaction disappears, which keeps the queue clean.

### #55 Deleted while your page was open — REMOVED_FROM_SERVICE

Same as #43: the stepper shows the failure on the step that checks the transaction, and closing refreshes the list.
