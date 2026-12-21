# Safe transaction life cycle: what "proposed" changes

Every difference between the two canvas pages "Safe transaction life cycle — app today" and "Safe transaction life cycle — proposed", for review. Frame numbers are the same on both pages, so each line can be checked by opening the two frames side by side. The same lines are in the blue changelog note under each proposed frame.

This file is written by the generator that writes the frames, so it changes together with them.

## On every frame

- The "Review Safe transaction" dialog is gone. Create, approve, reject and execute open the Safe transaction stepper, built on the app's standard transaction dialog. Signing a message has the steps Prepare transaction, Sign message, Submit signature; an onchain transaction keeps the standard steps.
- The card in that dialog is the Transactions row header as it is (date line and status tag). A transaction being created shows "Draft" and no date, then its real status once created.
- With no wallet connected, Approve, Reject and New transaction connect a wallet and check eligibility first ("Checking permissions"), as voting on a proposal does.

## Frame by frame

| Frame | Situation | What differs from the app today |
| --- | --- | --- |
| #4 | You declined the signature in your wallet — DRAFT | "Rejected by wallet" on the Sign message step, with "Resend to wallet". |
| #5 | Another transaction took its number while you reviewed it — DRAFT | The number updates to 13 with no message and the flow continues. |
| #6 | Your transaction was sent but no answer came back — DRAFT | The Submit signature step keeps its spinner while the app checks by itself. After a while (5 seconds here) Close becomes "Continue in background"; the check then finds the signature and the step completes. No orange state and no "Re-check" button. |
| #7 | The Safe queue refused your transaction — DRAFT | "Rejected by Safe queue" on the Submit signature step, with "Retry". |
| #8 | The Safe could not be read from the chain — DRAFT | "Unable to prepare transaction" on the first step, with "Retry". |
| #14 | No wallet connected — AWAITING_CONFIRMATIONS | Approve, Reject and New transaction connect a wallet and check eligibility first ("Checking permissions"); an owner then goes on to the dialog. |
| #18 | The details from the queue or our backend do not match its hash — AWAITING_CONFIRMATIONS | The hash check fails the first step ("Unable to prepare transaction"). Open: check with Kay. |
| #19 | The Safe and the Safe queue disagree on its version — AWAITING_CONFIRMATIONS | The review warning no longer shows in the dialog. Its place on the page (actions, Transaction details) is not designed yet. |
| #20 | Two readings of what it does disagree — AWAITING_CONFIRMATIONS | The review warning no longer shows in the dialog. Its place on the page (actions, Transaction details) is not designed yet. |
| #21 | Its hash cannot be checked — AWAITING_CONFIRMATIONS | The review warning no longer shows in the dialog. Its place on the page (actions, Transaction details) is not designed yet. |
| #22 | Part of it could not be read — AWAITING_CONFIRMATIONS | The review warning no longer shows in the dialog. Its place on the page (actions, Transaction details) is not designed yet. |
| #23 | It delegate-calls an address whose code could not be read — AWAITING_CONFIRMATIONS | The review warning no longer shows in the dialog. Its place on the page (actions, Transaction details) is not designed yet. |
| #24 | It delegate-calls an address with no code — AWAITING_CONFIRMATIONS | The dialog shows an orange warning card with a checkbox, "I understand this runs code from an unknown address", that enables Sign message. The warning next to the actions and the yellow Approve button are not designed yet. |
| #25 | It delegate-calls an unknown contract — AWAITING_CONFIRMATIONS | The dialog shows an orange warning card with a checkbox, "I understand this runs code from an unknown address", that enables Sign message. The warning next to the actions and the yellow Approve button are not designed yet. |
| #26 | It pays a gas refund out of the Safe — AWAITING_CONFIRMATIONS | The review warning no longer shows in the dialog. Its place on the page (actions, Transaction details) is not designed yet. |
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

## Canvas parts

- New: `SafeTxStepperDialog` (the stepper), `SafePermissionCheckDialog` (the eligibility check), `WsListItemSummary` (the row header, shared by the row and the stepper's card).
- Changed: `SafeTxLifecycle` (the proposed page mounts it).
- Frozen copy of the app today: `SafeTxLifecycleToday` and the `SafeLc*` frames. Not to be edited by hand; they catch up from the app.
