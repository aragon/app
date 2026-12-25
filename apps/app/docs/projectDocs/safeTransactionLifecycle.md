# Safe transaction lifecycle

Decision record for how the app decides what state a Safe transaction is in, what the connected wallet can do with it, and which part of that belongs to `app-backend`.

- **Status:** proposed, 2026-12-24. Owner: Platform team.
- **Spec:** [safe-tx-lifecycle](https://github.com/aragon/safe-tx-lifecycle), read at commit `d061949`. State names and edge IDs (E1 to E27) below are the spec's.
- **Tickets:** [APP-1247](https://linear.app/aragon/issue/APP-1247) (signing flow v2), [APP-1639](https://linear.app/aragon/issue/APP-1639) ("X and execute").
- **Scope:** Safe transactions the app creates, approves, rejects and executes, in workspaces and in governance bodies. Deploying a Safe is out of scope.

## Context

Before this work, the app had good building blocks for Safe transactions, but no single place that answered "what state is this in, and what can this wallet do?". The answer was worked out separately in three dialogs, the approval card of a transaction, the voting card of a Safe body and the workspace lists, and the answers differed:

- "Enough approvals" was computed in four ways. Only `safeTransactionUtils.getApprovalReadiness` used the current owners, the live threshold and the nonce.
- Only the SPP result dialog let the last missing owner approve by executing.
- An execution that the wallet cancelled or replaced stayed "pending" for the rest of the browser session, because nothing compared the Safe's nonce.
- `SafeTransactionDialog` showed the same error for a reverted execution, which can be retried, and for a failed one, which used up the nonce.
- An owner whose wallet is a contract was asked for a message signature that is not encoded as a contract signature.
- `modules/safe` and `plugins/safeMultisigPlugin` imported each other.

## Decisions

### 1. The backend supplies facts, the app interprets them

`app-backend` says what happened. The app decides what it means and what this wallet can do.

| `app-backend` | App |
|---|---|
| Queue, history, confirmations | Lifecycle state |
| Owners, threshold, version, current nonce | Available actions, and why one is blocked |
| Execution outcome; transactions removed or superseded | On-chain check right before signing or executing |
| Next free nonce, decoded actions | Building, signing, sending, following a pending execution |

- The backend may pre-filter a list for a wallet, as the to-do list does. The labels and buttons of its rows still come from the app's rules.
- Every response that lists transactions carries enough facts to run the rules, not a precomputed count. What is missing is listed in [Backend work](#backend-work).
- Backend data is good enough to render from, never to sign from. Owners, threshold and nonce are read from the chain immediately before the wallet opens.
- Proposing and confirming keep going through the app's `/api/safe` proxy. Moving them to `app-backend` can be decided later and does not affect the rest of this record.

### 2. The state is calculated, not stored

One pure function takes the known facts and returns the lifecycle. There is no state machine that holds a current state and no state library: other owners act from other devices and other apps, so a stored state would be wrong without anyone noticing.

Two facts can exist only in this browser:

- **An execution it has sent.** It is an input of the rules like the others (`hasPendingExecution`).
- **A transaction approved on-chain but not proposed yet**, while a contract wallet creates or rejects. The chain holds only the approved hash, the content is known here alone. No card or list shows it, so it is not an input of the rules: `resume` uses it to finish the proposal.

A dialog still has its own steps (preparing, signing, submitting). They describe the dialog, not the transaction, and stay out of the lifecycle.

### 3. One set of rules

```ts
// A proposed transaction
safeTransactionLifecycleUtils.getLifecycle({
    transaction,
    safe, // address, chain, owners, threshold, nonce
    competitors, // the other queued transactions at the same nonce; undefined when not known
    nonceUsedBy, // hash of the transaction that used the nonce, when known
    wallet, // address and whether it is a contract wallet; undefined when disconnected
    hasPendingExecution, // sent from this browser, not settled yet
});
// → { state, cancellation, slot, approvals, actions }

// A transaction that is not proposed yet
safeTransactionLifecycleUtils.getDraftActions({ safe, isCurrentNonceFree, wallet });
// → { create, createAndExecute }
```

A transaction that is not proposed yet has no hash, approvals or competitors, so it has actions but no state. The spec calls it `DRAFT`.

**States**

| State | When |
|---|---|
| `AWAITING_CONFIRMATIONS` | Fewer approvals than the threshold |
| `AWAITING_EXECUTION` | Enough approvals; executable only when its slot is next |
| `EXECUTION_PENDING` | This browser sent an execution that has not settled |
| `SUCCESS` | Executed, and its calls succeeded |
| `FAILED` | Executed, but its calls failed. The nonce is used up |
| `CANCELLED` | Another transaction used its nonce: rejected if that was a rejection, replaced otherwise |
| `OUTCOME_UNKNOWN` | Its nonce is used, but it is not known yet by what, or with which result |

`OUTCOME_UNKNOWN` is ours, not the spec's. The queue can lag behind the chain, so for a moment a transaction that just executed looks the same as a cancelled one. A used nonce alone never yields `CANCELLED`.

`REMOVED_FROM_SERVICE` (deleted from the queue, while the signatures already given stay valid on-chain) is added together with the endpoint that reports it, see B1 in [Backend work](#backend-work).

`HASH_APPROVED_ONCHAIN` is not a displayed state: no list or card has a transaction to show yet. It does occur while a contract wallet creates a transaction (see [Approve](#4-operations-are-plain-functions-with-typed-results)), as a step of that operation.

**Approvals** count one per current owner with a well-formed signature, against the live threshold. The service's `confirmationsRequired` is not used for a queued transaction.

This is what we display, not proof that the transaction can execute. The service checks a contract signature once, on submission, and the owner contract can invalidate it later while the count stays the same. `execute` therefore checks the signatures on-chain before the wallet opens, and returns `refused` when they no longer pass.

**Slot** says whether the transaction's nonce is the Safe's current one, and holds the queued rejection of that nonce, if there is one. Competitors come from the Safe's whole stored queue, never from the page of a list: a rejection can sit on another page or be filtered out. When they are not known, `reject` and `rejectAndExecute` are blocked with `QUEUE_UNKNOWN`, not offered on a guess.

**Actions** on a proposed transaction are `approve`, `execute`, `approveAndExecute`, `reject` and `rejectAndExecute`, and on a new one `create` and `createAndExecute`. Each is either available or blocked with one reason code, such as `NOT_OWNER` or `WAITING_FOR_NONCE`. The codes and the order in which they apply are in `SafeActionBlockedReason`. The UI maps the code to text, and decides whether to hide, disable or explain the action.

- The rules return codes and never translated text.
- Content warnings (an incomplete action, a delegate call to an unknown contract, a gas refund) are not part of the lifecycle and block none of its actions, nor does a failed last simulation. `useSafeTransactionWarnings` reads them all, and the owner sees them on the row, the approval card and the dialog that signs or executes. The ones about an action also show on the action itself. Only a transaction whose content does not match its hash stops a signature.
- `execute` is open to any connected wallet once there are enough approvals, as the contract allows and as Safe's own app does. An account that is not an owner adds no approval, so it can only send those already given and never has to sign first. Every other action needs an owner, also the ones that approve or create and execute in one step. The voting card of a Safe body still limits it to owners until step 5, as its dialog refuses any other wallet. The cards show the actions that need an owner to other wallets too, and tell them why they cannot take them on click.
- `approve` stays available past the threshold, also while the transaction waits for its nonce.
- An execution sent from this browser blocks only the actions that execute. Owners can still approve or reject while it is stuck.
- Every action that executes needs the transaction's nonce to be the Safe's current nonce. The rules check it to offer the action, and `execute` reads it from the chain again right before the wallet opens. For `rejectAndExecute` this is the nonce of the transaction being rejected.
- `approveAndExecute` needs a transaction that is exactly one approval short, and a connected owner who has not approved it. This is the spec's `caller_completes_threshold`.
- `rejectAndExecute` needs the same of the queued rejection: exactly one approval short, and not approved by the connected owner. Without a queued rejection it needs a threshold of 1.
- `createAndExecute` needs a threshold of 1 and a free current nonce. A new transaction takes the lowest free nonce, so one queued further back does not hold it up.
- An action that executes also says whether the owner must sign first, so that the dialog can announce two wallet prompts. A contract wallet that would have to sign first is blocked with `CONTRACT_WALLET_UNSUPPORTED` (see [below](#when-the-sender-must-sign-first)).
- `createAndExecute`, and `rejectAndExecute` without a queued rejection, execute directly, without a proposal (E8), because APP-1639 asks for one wallet transaction. The service's queue never holds them, so until they are mined only this browser knows about them.

### 4. Operations are plain functions with typed results

Signing, proposing, confirming, executing and following an execution live outside React and return a result the caller can branch on, such as accepted, uncertain, refused or reverted. Before the wallet opens, a `prepare…` function reads the chain and the queue, and stops with a reason code when the action is no longer possible. Hooks around them add query invalidation, analytics and translation.

- **Reject** proposes the rejection of a nonce, or confirms it when the queue already holds it. The hash of a rejection is fixed by its nonce, so a second proposal would be the same transaction.
- **Approve** is a message signature for an ordinary account and an on-chain `approveHash` transaction for a contract wallet. An EIP-7702 account has code but signs like an ordinary account, so having code is not enough to tell the two apart.
- **A contract wallet creates or first rejects** in the opposite order, provided that the service accepts it. A proposal needs a signature, so the wallet would call `approveHash` first (E6), and once that is mined the app would propose with the approved-hash entry as the only signature (E7). No scenario of the spec covers that proposal, so this is decided only after a test against the service. Until then, contract wallets cannot propose a new transaction or a first rejection (`CONTRACT_WALLET_UNSUPPORTED`). Approving a transaction that is already queued is not affected.
- **Execute** can be sent again after the wallet dropped or delayed it, but only after reading the Safe's nonce. If it has moved, the outcome is looked up instead. If it has not, a duplicate can only revert, because its first approval is tied to the transaction hash.
- **The first approval passed to the Safe is always tied to the hash.** Sometimes the owner has to sign before executing for that. See [below](#when-the-sender-must-sign-first).
- **Every write the service has a record of** asks the backend to sync that transaction: a proposal, a confirmation, and an `approveHash` of a proposed transaction. The SPP dialog does so too. The sync reads the transaction from the service by its hash, so there is nothing to sync after an approval that comes before the proposal (E6), where it follows the proposal instead. An execution is not synced: the backend indexes it from the chain on its own, and a sync before that would drop the queued row from the workspace lists while the executed one does not exist yet.
- **An uncertain write** (no answer from the service) is checked against the queue before it is offered again.

#### When the sender must sign first

`execTransaction` has no nonce parameter. The Safe computes the hash from its current nonce and checks the approvals against it, so an approval over the hash is what ties an execution to its nonce. There is one exception: an owner who sends the execution counts as approving it, and the Safe does not check any hash for that approval, not even when the owner called `approveHash` before.

The Safe checks only the first approvals of the payload, in ascending order of owner address, as many as the threshold **at the moment of execution**. If the sender's approval comes first and the threshold is 1 by then, it is the only one checked, and nothing ties the execution to a nonce. That includes a Safe whose threshold was 2 when the wallet opened, and was lowered by a transaction mined in between. Then:

- **Wrong nonce.** If another transaction is mined first, the Safe runs this one at the next nonce. A rejection then uses up the nonce of a transaction nobody meant to reject. Reading the nonce before the wallet opens narrows this gap but does not close it.
- **Double run.** If the execution is sent twice, both can succeed, at nonce N and N+1, and the actions run twice.

**The rule:** the first approval in the payload, sorted by owner address, is tied to the hash, whatever the threshold was when we read it. At any other nonce the Safe then reverts. `execute` builds the payload like this:

1. If the other approvals reach the threshold, the sender's untied approval is left out.
2. If the sender's approval is needed and another owner's comes first, the sender's implicit approval is used. There is no extra prompt.
3. If the sender's approval is needed and would come first, the owner signs the hash and that signature is used. With a threshold of 1 and no other approval this is always the case. It is a second wallet prompt, but still one wallet transaction, as APP-1639 asks.

**Contract wallets** cannot sign in case 3, because the app does not produce contract signatures (ERC-1271) yet. The action is blocked with `CONTRACT_WALLET_UNSUPPORTED`. The wrong nonce is also more likely for them, because an owner that is itself a Safe can take hours to approve the execution. They can still approve with `approveHash` and let another owner execute, because their approval is tied to the hash when they are not the sender. A Safe whose only owner is a contract wallet cannot execute from the app until it produces contract signatures, unless the transaction already carries one made elsewhere.

This must be explained where it is implemented: in the JSDoc of `send`, the part of `execute` that builds the payload, and of the rule that blocks contract wallets, with a link to this section. The tests cover a wrong nonce, a double run, and a threshold lowered from 2 to 1 after sending, so that nobody removes the signature as a redundant prompt.

### 5. The core stays free of governance

| Part | Place |
|---|---|
| Rules | `modules/safe/utils/safeTransactionLifecycleUtils` |
| Operations | `modules/safe/utils/safeTransactionOperationUtils` |
| Service client and response types | `shared/api/safeService` |
| Hooks, cards, dialogs | `modules/safe` |
| SPP report: building it, checking its effect in the receipt | `plugins/sppPlugin` |

Plugins import from `modules/safe`, never the other way round. Until step 5, the SPP dialog and the review of a report that only it shows are the exception. The rules import neither React, nor translations, nor wagmi. Requests to a Safe service are made only by `shared/api/safeService`, so a change of service stays behind it.

Existing utilities (`safeTransactionUtils`, `safeTransactionEnvelopeUtils`, `safeExecutionOutcomeUtils`, `safeProtocolKitUtils`) are reused. The weaker duplicates are deleted when their last caller moves: `isThresholdReached`, `hasAddressConfirmed`, `workspaceTransactionUtils.isExecutable`, and the private copies in the SPP dialog.

### 6. The spec is the test plan

The rules are tested with a table of cases taken from the spec's scenarios, each naming the edge it covers. When the spec changes, we update the table and the commit named at the top of this record.

## Backend work

This table is the only list of what the app needs from `app-backend`. Each row gets a ticket, and small rows that touch the same code can share one.

| ID | Needed for | Today | Change in `app-backend` | Ticket |
|---|---|---|---|---|
| B1. One transaction by hash | Telling executed, rejected, replaced and removed transactions apart, in the voting card and its summary. The dialogs do not need it: they say "No longer executable" for all of these. Checking an uncertain write without paging through the queue and the history | The stored transaction has the state, but no endpoint reads it by hash. `superseded` does not say by what | An endpoint that returns the stored transaction, its state, and `nonceUsedBy`: the hash of the executed transaction stored at the same nonce, left out when there is none | [APP-1643](https://linear.app/aragon/issue/APP-1643) |
| B2. Facts on workspace list rows | Status and buttons of the rows, step 6 | Rows carry the number of confirmations and `confirmationsRequired` | Add the confirmations, the Safe's owners, threshold and nonce, and the competitors | [APP-1644](https://linear.app/aragon/issue/APP-1644) |
| B3. Facts on to-dos | The same for to-dos, step 6 | Rows carry the confirmations, threshold and nonce. Owners are missing, and `hasNonceRival` does not say whether the competitor is a rejection or who approved it | Add the owners, and the competitors in place of `hasNonceRival`, in the shape of B2 | [APP-1644](https://linear.app/aragon/issue/APP-1644) |
| B4. Execution and on-chain approval indexed | The execute dialogs, and the approve dialog of a contract wallet, report success once the lists show it, step 3. Until then both report success once the transaction is mined | The indexing status endpoint has no check for Safe executions or for `approveHash` | A check type for each | [APP-1587](https://linear.app/aragon/issue/APP-1587) |
| B5. Queue Service | Everything that reads the queue, step 7 | `safeTxService` calls the endpoints that Safe removes | Move those reads to the Queue Service | [APP-1645](https://linear.app/aragon/issue/APP-1645) |

**Competitors** are the other live transactions at the nonce of a row, from the Safe's whole stored queue: hash, nonce and confirmations. They are left out when the stored queue is incomplete, so that the app can tell "none" from "not known". The app works out which one is a rejection.

**`nonceUsedBy`** is known soon after an execution. The execution event settles a transaction that the backend already stores. For one it never saw queued, such as a direct execution (E8), the event triggers a read of the Safe's history that skips the cache. Until that read succeeds the state stays `OUTCOME_UNKNOWN`.

Showing a failed execution as "Failed" needs no backend change: the row reads `isSuccessful`, which the workspace list returns.

**How a need gets on the list.** While working on an app step, we add a row when the rules lack a fact that the app cannot read reliably itself. The row says what needs the fact and what is returned today. A label, a reason or a "can execute" flag is never a row, because those are the app's to decide. The app does not wait or guess in the meantime: it passes the fact as not known, and the rules answer `OUTCOME_UNKNOWN` or `QUEUE_UNKNOWN`.

**How it ships.** The backend goes first, and only adds fields, because the released app keeps reading the old ones. The app then uses the new field in its own PR. An old field, such as `hasNonceRival`, is removed after an app release that no longer reads it.

**Order**

1. **B1**, for the voting card and its summary.
2. **B5** on its own track, released before 19 January 2027. B1, B2 and B3 read the transactions that the backend stores, not Safe's service, so neither side waits for the other.
3. **B2 and B3** together, then the workspace lists move to the rules (step 6).
4. **B4**, after the execute dialog of step 3.

## Out of scope

Not built now, and left open by the design: deleting a queued transaction (E23), replacing one with something other than a rejection, delegates, proposals by nested owners (E2), and producing contract signatures (ERC-1271). Contract signatures made elsewhere are still counted and passed to the Safe, as today. Approving before proposing (E6) and executing without a proposal (E8) are built only for the cases named above.

## Delivery

| Step | Content |
|---|---|
| 1. Rules and operations | `safeTransactionLifecycleUtils`, `safeTransactionOperationUtils` and their tests. No visible change |
| 2. Existing flows | The two cards read the rules, and the SPP dialog executes through the shared `execute`; duplicates go |
| 3. Signing flow v2 | APP-1247, in four parts: the create, approve and reject dialogs, the execute dialog, the warnings, and the transaction page |
| 4. "X and execute" | APP-1639, built so that the SPP dialog can reuse it |
| 5. SPP dialog | Moves onto the shared rules and signing operations, and into the SPP plugin |
| 6. Workspace lists | Rows and to-dos read the rules, once B2 and B3 are released |
| 7. Queue Service | The client in `shared/api/safeService` and the backend's queue reads move together |

The old create, approve and execute dialogs are not refactored in step 2, because step 3 replaces them.

**Step 7 has a deadline.** Safe [removes the queue endpoints](https://safe.global/blog/new-queue-service-multichain-by-default) of its Transaction Service on 19 January 2027. Step 7 depends on none of the UI steps, so it does not have to wait for them. The same team owns both the app and the backend part, and the two switch together: Safe copies data between its two services with a delay of a few seconds, and in that gap a new transaction can be missing or its nonce handed out twice.

## Consequences

- A rule changes in one place, and every card, list and dialog agrees.
- Lists need more data per row, so the workspace lists wait for B2 and B3. The cards do not.
- The rules run on every render of a list row, so they stay synchronous and cheap.
- Until step 5, the SPP dialog keeps its own copy of the rules.

## Open questions

- Does the service accept a proposal whose only signature is an approved-hash entry? The spec's scenarios only cover one sent together with another owner's signature. The answer decides whether contract wallets can create and first reject.
