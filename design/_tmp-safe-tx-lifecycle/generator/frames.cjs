const fs = require('fs');
const src = fs.readFileSync(__dirname + '/logic.js', 'utf8');
const api = new Function('DCLogic', 'window', src + '\nreturn { SITUATIONS };')(class {}, {});
const DIMLABEL = { state: 'model state', lives: 'where it exists', confirmations: 'confirmations', nonce: 'nonce position', slot: 'slot', execution: 'execution', safe: 'Safe owners / threshold', wallet: 'your wallet', page: 'your page' };
const sits = api.SITUATIONS.map((x) => ({ id: x.id, title: x.title, base: x.base, vary: x.vary, differs: x.differs }));
const cap = (id) => id[0].toUpperCase() + id.slice(1);
// the baseline page (app today) keeps the first files; the proposed page gets its own, mounting the live parts
const file = (id) => 'SafeLc' + cap(id) + '.dc.html';
const pfile = (id) => 'SafeLcProposed' + cap(id) + '.dc.html';
const TODAY = '2026-12-11';
// SANDBOX: a fork of the proposed page to explore on. Its own logic, markup and approval card, so nothing done there reaches the other
// two pages. It has the same frames in the same places, plus the ones only it needs, at the end
const sfile = (id) => 'SafeLcSandbox' + cap(id) + '.dc.html';
const sapi = new Function('DCLogic', 'window', fs.readFileSync(__dirname + '/sandbox.logic.js', 'utf8') + '\nreturn { SITUATIONS };')(class {}, {});
const ssits = sapi.SITUATIONS.map((x) => ({ id: x.id, title: x.title, base: x.base, vary: x.vary, differs: x.differs }));
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const ROWS = [
  ["Before the Safe queue: DRAFT, HASH_APPROVED_ONCHAIN", ['draft', 'draftThreshold1', 'hashApproved']],
  ["What can go wrong when you create (starts from #1)", ['crWalletReject', 'crQueueChanged', 'crUncertain', 'crFailed', 'crLoadFailed']],
  ["Waiting for approvals: AWAITING_CONFIRMATIONS", ['acSign', 'acDelegate', 'acApproved', 'acLast', 'acNonOwner', 'acDisconnected', 'acOnchain', 'acThresholdRaised', 'acOwnerRemoved']],
  ["Warnings in the review (starts from #9)", ['waHashMismatch', 'waVersionMismatch', 'waDecoderDisagreement', 'waHashUnverifiable', 'waIncompleteBatch', 'waDelegateTargetUnresolved', 'waCodelessDelegateCall', 'waUnrecognisedDelegateCall', 'waGasRefund']],
  ["What can go wrong when you approve (starts from #9)", ['apWalletReject', 'apNetworkReject', 'apUncertain', 'apFailed', 'apContractOwner', 'apConnectNonOwner']],
  ["Ready to execute: AWAITING_EXECUTION", ['aeReady', 'aeNotConfirmed', 'aeWaiting', 'aeBlockedEmpty', 'aeNonOwner', 'aeThresholdLowered', 'aeContractSig']],
  ["What can go wrong when you execute (starts from #33)", ['exWalletReject', 'exFailed', 'exInnerFailure', 'exNotReady']],
  ["Competing for the same number: the slot (EMPTY, SINGLE, CONFLICT, CONSUMED)", ['slotRejectionQueued', 'slotRejectionReady', 'slotReplacement']],
  ["Sent, not yet in a block: EXECUTION_PENDING", ['pending', 'pendingOther']],
  ["Finished on chain: SUCCESS, FAILED, CANCELLED", ['success', 'outside', 'failed', 'cancelledReplaced', 'cancelledRejected']],
  ["Taken out of the queue without running: REMOVED_FROM_SERVICE (compared with #1)", ['removed', 'removedStale']],
  ["Rejecting when your signature is the last one needed (compare #44 and #33)", ['slotRejectionLast', 'rejectThreshold1', 'slotRejectionLastRow']],
  ["The simulation's result (compare #33)", ['simFail']],
];
const PROWS = [...ROWS, ["Many approvals (proposed only; compare #33)", ['manySigners']]];
const SROWS = [...ROWS, ["More than one action (sandbox only; compare #9)", ['batch']]];
const PONLY = ['manySigners'];
const all = PROWS.flatMap((r) => r[1]);
const missing = sits.filter((s) => !all.includes(s.id)).map((s) => s.id);
if (missing.length || all.length !== sits.length) throw new Error('rows vs situations: ' + missing);
const byId = Object.fromEntries(sits.map((s) => [s.id, s]));
const NOTES = fs.existsSync(__dirname + '/notes.json') ? JSON.parse(fs.readFileSync(__dirname + '/notes.json', 'utf8')) : {};
const writeFrame = (s, out, part, which) => {
  const props = {
    $preview: { width: 1440, height: 900 },
  };
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(s.title)}</title>
<script src="./support.js"></script>
<script src="flags.js"></script>
<script src="links.js"></script>
<script src="address-book.js"></script>
<script src="action-views.js"></script>
<link rel="stylesheet" href="ds/aragon-gov-ui-kit/tokens.css">
<link rel="stylesheet" href="ds/aragon-gov-ui-kit/components/bundle.css">
<link rel="stylesheet" href="app.css">
<link rel="stylesheet" href="proto.css">
<script src="ds/aragon-gov-ui-kit/components/lib/react-hook-form.js"></script>
<script src="ds/aragon-gov-ui-kit/components/bundle.js"></script>
<script src="actions.js"></script>
<script src="form-errors.js"></script>
</head>
<body>
<x-dc>
<helmet>
<style>
body{margin:0}
</style>
</helmet>
<dc-import name="${part}" situation="${s.id}" hint-size="100%,900px"></dc-import>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='${JSON.stringify(props)}'>
// Safe transaction life cycle (${which}), situation "${s.id}": ${s.title.replace(/\n/g, ' ')}.
// The situation, the app view and the model panel live in ${part}.dc.html. No tweaks: the frame shows this one situation.
class Component extends DCLogic {}
</script>
</body>
</html>
`;
  fs.writeFileSync('/home/user/app/design/canvas/' + out, html);
};
for (const s of sits) {
  if (!PONLY.includes(s.id)) writeFrame(s, file(s.id), 'SafeTxLifecycleToday', 'app today');
  writeFrame(s, pfile(s.id), 'SafeTxLifecycle', 'proposed');
}
for (const s of ssits) writeFrame(s, sfile(s.id), 'SafeTxLifecycleSandbox', 'sandbox');
// what the stepper changes in a frame, for its changelog
const STEPPER = {
  manySigners: '#60: new, only on this page. The approval card\'s log shows up to 8 entries in full. From 9 on it folds its middle: the first two entries, a break in the timeline with one button, "Show 5 hidden approvals", then the last two approvals and what comes next. The button opens the rest in place.',
  crWalletReject: '#4: "Rejected by wallet" on the Sign message step, with "Resend to wallet".',
  crQueueChanged: '#5: the number updates to 13 with no message and the flow continues.',
  crUncertain: '#6: the Submit signature step keeps its spinner while the app checks by itself. After a while (5 seconds here) Close becomes "Continue in background"; the check then finds the signature and the step completes. No orange state and no "Re-check" button.',
  crFailed: '#7: "Rejected by Safe queue" on the Submit signature step, with "Retry".',
  crLoadFailed: '#8: "Unable to prepare transaction" on the first step, with "Retry".',
  apWalletReject: '#27: "Rejected by wallet" on the Sign message step, with "Resend to wallet".',
  apNetworkReject: '#28: the standard "Switch network" card, then "Rejected by wallet" on the Sign message step.',
  apUncertain: '#29: the Submit signature step keeps its spinner while the app checks by itself. After a while (5 seconds here) Close becomes "Continue in background"; the check then finds the signature and the step completes. No orange state and no "Re-check" button.',
  apFailed: '#30: "Rejected by Safe queue" on the Submit signature step, with "Retry".',
  apContractOwner: '#31: the approval is sent as an onchain transaction (the transaction variant), not refused.',
  exWalletReject: '#40: "Rejected by wallet" on the Sign transaction step, with "Resend to wallet".',
  exFailed: '#41: "Rejected by wallet" on the Sign transaction step, with "Resend to wallet".',
  exInnerFailure: '#42: the stepper finishes as normal. The row\'s status tag reads "Failed", in red, where the app says "Executed". Nothing inside the row changes.',
  failed: '#51: same as #42. The row\'s status tag reads "Failed", in red, where the app says "Executed". Nothing inside the row changes.',
  exNotReady: '#43: "No longer executable" on the first step.',
  pending: '#47: opens on the Confirm transaction step with a spinner, as the standard dialog waits for a block. After 90 seconds (6 here) the standard warning and "Resend to wallet" appear; clicking it first opens the app\'s "Your previous transaction may still succeed" dialog ("Retry transaction" / "Go back"), as for every onchain transaction.',
  slotRejectionQueued: '#44: Reject transaction adds your approval to the rejection already queued, in the signing dialog titled "Reject transaction".',
  removedStale: '#55: "No longer executable" on the first step.',
  waHashMismatch: '#18: the hash check fails the first step ("Unable to prepare transaction").',
};
for (const id of ['waVersionMismatch', 'waDecoderDisagreement', 'waHashUnverifiable']) STEPPER[id] = 'The review warning is removed, and with #20 its block too. Nothing goes on the page in its place. The frame opens on the row with the dialog closed.';
STEPPER.waGasRefund = '#26: the orange warning is gone with the review dialog, so the frame opens on the row with the "Transaction details" card expanded. That card is the last one, under the actions, collapsed on every other frame, and lists what "Verify transaction details" held in the dialog: Safe address, Nonce, Safe tx gas, Base gas, Gas price, Gas token, Refund receiver, Domain hash, Message hash and Transaction hash. When there is a refund, a "Gas refund" line comes second: "Pays up to 0.002 ETH for gas to whoever executes."';
for (const id of ['success', 'failed']) STEPPER[id] = 'An executed transaction keeps the approval card, its log and "Transaction details", without buttons. The summary block ("Executed by", "Total actions", "Transaction", "Executed on") is gone: the log ends with "Executed by" and the date, and the onchain transaction is the last line of "Transaction details".';
STEPPER.simFail = '#59: new. The simulation card is gone from every frame; "Simulate transaction" is a secondary button between the main action and Reject, and opens the app\'s "Simulate actions" dialog. The button is always plain secondary, whatever the last result. When the last simulation failed (this frame), the warning is on the action at risk: "Execute Safe transaction" is yellow, the row header gets the warning icon, and the sign dialog shows a warning card titled "Likely to fail".';
for (const [id, n, hdr] of [['waDelegateTargetUnresolved', '#23', '"signMessage" on "SignMessageLib"'], ['waCodelessDelegateCall', '#24', '"signMessage" on "SignMessageLib"'], ['waUnrecognisedDelegateCall', '#25', '"signMessage" on "SignMessageLib"']]) STEPPER[id] = n + ': one state with #23, #24 and #25, marked the way #22 is. The action that runs code from an external contract address (' + hdr + ') has the warning icon, with the tooltip "Runs code from an external contract address", and inside it an alert with that title and "This action runs another contract’s code as if it were the Safe’s own." Approve (and Execute) are yellow, and the dialog they open shows the warning card "Runs code from an external contract address" with a yellow Sign message. The row header\'s icon is the warning icon, with the card\'s title as its tooltip. The action is otherwise an ordinary decoded one, with "View as" and its parameters. Nothing is blocked. The frame opens on the row with the dialog closed.';
STEPPER.waIncompleteBatch = '#22: the frame draws the case where one more action runs than the app can fully read (its stated data length runs past the end of the bundle). That action is one more item at the end of the list, built from the app\'s item for an action it cannot decode: titled with the function\'s name, "transfer", which sits in the first four bytes of the data and was read, with the warning icon because its inputs were not; then the contract\'s name and address, which were read; inside, in the app\'s alert for an action it cannot decode, new wording: "Action is incomplete" / "Some of this action’s data is missing, so its effects may not be what you or whoever created it intend.", above the raw bytes. "Total actions" counts 2. Approve (and Execute) take the kit\'s yellow warning button, and the dialog they open shows the warning card established for #25: "This transaction has an incomplete action" and the same sentence. No checkbox: Sign message is enabled, and it is yellow like Approve. The row header\'s icon becomes the warning icon, in the dialog\'s card too. Both warning icons say why on hover, each with a string already on screen: the header\'s is the dialog card\'s title, "This transaction has an incomplete action"; the action\'s is its alert\'s title, "Action is incomplete" (a change to the kit\'s action header; the frame uses the browser\'s own tooltip there). No message above the list. The frame opens on the row with the dialog closed, and lists a second, ordinary transaction (NCS-13) below it for comparison. Not drawn: a bundle that will fail outright (a wrong action type), which needs only the "Executable" row reading "Likely to fail"; and leftover bytes too short to hold an address.';
STEPPER.outside = '#50: the actions show the list\'s existing loading state (a skeleton row, the footer disabled) instead of "The actions of this transaction could not be loaded. Try again later." "Total actions" shows a spinner with "Loading actions data" (the app\'s existing string) until the count is known, the way the simulation rows show "Simulating". The app checks again every 2 seconds, 10 times (about 20 seconds), the rule it already uses while actions decode. If they have not arrived by then, it shows today\'s message.';
STEPPER.apConnectNonOwner = '#32: after connecting, the app checks eligibility before any dialog opens, as it does for a vote on a proposal: "Checking permissions", then "Not eligible to approve" / "You don’t meet the approval requirements." with "Safe ownership: Not an owner of this Safe" and "OK". The sign dialog never opens. The strings are the app\'s with "vote" and "voting" replaced by the action.';
STEPPER.acDisconnected = '#14: Approve, Reject and New transaction connect a wallet and check eligibility first ("Checking permissions"); an owner then goes on to the dialog.';
STEPPER.draftThreshold1 = '#2: on a Safe that needs one approval, with nothing else waiting in its queue, "Create transaction" has a dropdown arrow and opens a menu: "Create and execute" and "Create only". The frame opens on the wizard with the menu open. "Create and execute" opens the transaction dialog titled "Create and execute" ("To create and execute the transaction, confirm the onchain transaction in your wallet."), one wallet transaction, ending on "Executed". "Create only" opens "Queue transaction" as before. The four menu labels and the dialog\'s title and sentence are new strings.';
STEPPER.slotRejectionLast = '#56: others already rejected and you are the last of three. "Reject transaction" has a dropdown arrow and opens a menu: "Reject and execute" and "Reject only". The frame opens with the menu open. "Reject and execute" opens the transaction dialog titled "Reject and execute" ("To reject the transaction and execute the rejection, confirm the onchain transaction in your wallet."): one wallet transaction adds your approval to the queued rejection and executes it, which cancels the transfer. "Reject only" adds your approval as in #44. On the rejection\'s own row, "Approve transaction" is the menu from #12. The menu labels and the dialog\'s title and sentence are new strings.';
STEPPER.slotRejectionLastRow = '#58: the same situation as #56, from the rejection\'s own row. "Approve transaction" has a dropdown arrow and opens the menu from #12: "Approve and execute" and "Approve only". The frame opens with the menu open. "Approve and execute" is the same wallet transaction as "Reject and execute" in #56: it approves the rejection and executes it, which cancels the transfer. The app\'s list opens one row at a time, so the two ways in are two frames.';
STEPPER.rejectThreshold1 = '#57: nobody has rejected and yours is the only approval needed. "Reject transaction" has a dropdown arrow and opens a menu: "Reject and execute" and "Reject only". The frame opens with the menu open. "Reject and execute" creates and executes the rejection in one wallet transaction, which cancels the transfer. "Reject only" queues the rejection as before. Safe\'s own app does not offer this on a new rejection.';
STEPPER.acLast = '#12: when your approval is the last one needed and the transaction is the next one the Safe runs, "Approve transaction" has a dropdown arrow and opens a menu: "Approve and execute" and "Approve only". The frame opens with the menu open. "Approve and execute" opens the transaction dialog of that name, one wallet transaction; "Approve only" opens the signing dialog as before. The same holds on every frame where the condition is met, whatever the button\'s color: a yellow button opens the same menu and stays yellow. The line under the card ("Your approval is the last one needed.") is not drawn.';
// canvas-layout.json: the page
const lp = '/home/user/app/design/canvas-layout.json';
const layout = JSON.parse(fs.readFileSync(lp, 'utf8'));
const NUM = Object.fromEntries(SROWS.flatMap(([, ids]) => ids).map((id, i) => [id, i + 1])); // #1.. in reading order, the same on both pages
NUM.manySigners = ROWS.flatMap(([, ids]) => ids).length + 1; // only on "proposed"
const sById = Object.fromEntries(ssits.map((x) => [x.id, x]));
const rowsFor = (f, changelog, rows = ROWS, by = byId) => rows.map(([title, ids]) => ({ title, artboards: ids.map((id) => {
    const x = by[id];
    const note = NOTES[id] ? NOTES[id].note : x.base
      ? '◆ Varies: ' + x.vary.map((k) => DIMLABEL[k]).join(', ') + '. Compared with "' + byId[x.base].title + '": ' + x.differs
      : '◆ Baseline: ' + x.differs + ' Other frames are compared with this one.';
    const a = { file: f(id), title: '#' + NUM[id] + ' ' + x.title, note };
    if (changelog) a.changelog = 'Changelog\n' + TODAY + ': copied from "app today".\n' + TODAY + ': dialogs replaced by the Safe transaction stepper, built on the app\'s standard transaction dialog. "Review Safe transaction" is gone.\n' + TODAY + ': the dialog\'s card is the Transactions row header as it is (date line and status tag); a transaction being created shows "Draft" and no date.' + (STEPPER[id] ? '\n' + STEPPER[id] : '');
    return a;
  }) }));
const BODY = [
  'HOW TO READ THIS PAGE',
  'Each frame is one situation of a Safe transaction, from the life cycle model (aragon/safe-tx-lifecycle, model/lifecycle.yaml, the source of truth for which situations exist).',
  '• Left: the app as it is today, with its own buttons and dialogs.',
  '• Right, on yellow: the model, not app UI. The transaction\'s state, its slot, the gaps between the app and the model, and every transition of the yaml for that state, which you can apply.',
  '• No tweaks: each frame shows one situation.',
  '',
  'THE SAFE',
  '5 owners, 3 approvals needed, unless a frame says otherwise. Titles and notes count against the 3 needed ("1 of 3").',
  '',
  'ROWS',
  '• Top to bottom, in life cycle order.',
  '• A row\'s first frame is the ordinary case; every other frame in the row is compared with it.',
  '• A row whose title names a frame ("starts from #…", "compared with #…") is compared with that frame instead.',
  '• "What can go wrong…" and "Warnings in the review" are not states of the model: each frame opens on what a dialog shows when something goes wrong, or on a review warning.',
  '• Successes have no frame: click the dialog\'s button in the frame the row starts from.',
  '',
  'THE NOTE UNDER A FRAME',
  '• What changes: the fact from the model that differs from the frame it is compared with.',
  '• Now: how today\'s screen shows it, or that nothing changes.',
  '• Recommended: an idea for how the screen could show it.',
  '• The ◆ rows of the yellow panel are the model\'s dimensions that differ.',
  '',
  'ON EVERY FRAME (not repeated in the notes)',
  '• The approval card counts against all 5 owners ("1 of 5 members"), so only the mark on its bar shows the 3 needed. Count against the 3 needed instead ("1 of 3 approvals").',
  '• Under the Votes tab\'s list, the pagination "x of y Confirmations" with a full bar looks like an approval count. Hide it when every approval fits on one page.',
].join('\n');
const SANDBOX_NOTE = [
  'SANDBOX: a copy of "proposed" to explore on. Nothing here changes the other two pages. Same frames in the same places; #60, at the end, is only here.',
  '',
  'WHAT IT TRIES',
  'Each level looks different, in the order an owner needs it:',
  '1. Title: what the transaction does, and its status.',
  '2. Approving: one card right under the title. The count, the log, any alert, and all the buttons: Approve, Simulate, Reject.',
  '3. Actions: one joined list, from the "Joined lists test" draft. The transactions stay separate cards: actions run together as one transaction, and each transaction has its own status and decision.',
  '4. Transaction details: a closed card at the bottom, opened, it is a definition list with a line under every row. "Download as JSON" is a round icon on its header, matching the caret beside it.',
  '',
  'THE EIGHT CONCERNS',
  '1. The actions have no container. SOLVED: they are one joined list.',
  '2. "More" has lost its parent. SOLVED: it is gone. "Expand all" is dropped, and "Download as JSON" is an icon on the header of the transaction details.',
  '3. The log is in the wrong parent. NOT A PROBLEM AFTER ALL: the count is the total and the log is what it is made of, so they stay together.',
  '4. Simulate is in the wrong parent. NOT A PROBLEM AFTER ALL: it is a check you do before you decide, and its result bears on the decision (#59), so it stays with Approve and Reject.',
  '5. Transaction details looks like an action. SOLVED: it is a card again, but the actions are now one joined list, and this comes after it.',
  '6. Transaction details is a sibling of what it describes. NOT SOLVED: it is a card beside the other two. Being last and closed makes it the least important, not a different kind of thing. Without the card its fields floated.',
  '7. The decision comes before its subject. PARTLY: the title says what the transaction does, so the subject comes first. With several actions the title only says "3 actions", so you still have to scroll to see what they are.',
  '8. One warning on three levels. NOT SOLVED: the warning is on the action, on the row\'s icon and on the yellow button. The row\'s icon is there open or closed, because the transaction has the problem either way.',
  '',
  'ALSO NEW',
  '• The row is titled by what the transaction does ("Transfer 2,500 USDC to lenaweber.eth", "3 actions", "Onchain rejection"). The Safe\'s name moves to the second line. The sign dialog\'s card follows.',
  '',
  'NOT SOLVED',
  'The titles need a sentence for every kind of action. Only transfers are written. The rest fall back to the function and the contract, as in #25.',
  '',
  'LOOK AT',
  '#60 three actions • #22 an incomplete action, and a closed row below it • #59 a failed simulation • #9 one action • #49 executed • #26 details open • #45 a rejection • #50 executed outside the app',
].join('\n');
const LC_PAGES = [
  {
    id: 'safe-lifecycle',
    name: 'Safe transaction life cycle — app today',
    note: 'APP TODAY: how the app renders every state of the Safe transaction life cycle now. The baseline: do not design on this page; design on "Safe transaction life cycle — proposed", where each frame sits in the same place. These frames mount frozen copies (SafeTxLifecycleToday, SafeTxVotingCardToday, SafeFlowTxDialogToday, SafeTransactionFlowDialogToday, SafeFlowReviewContentToday).\n\n' + BODY,
    partPage: 'parts-safe',
    rows: rowsFor(file, false),
  },
  {
    id: 'safe-lifecycle-proposed',
    name: 'Safe transaction life cycle — proposed',
    note: 'PROPOSED: design here. Each frame shows the same situation as the frame in the same place on "app today". These frames mount SafeTxLifecycle, SafeTxVotingCard (which the Transactions and Safe transaction prototypes mount too, so a change to it shows there as well) SafeTxStepperDialog, the proposed dialog, SafePermissionCheckDialog, the eligibility check before it, and WsListItemSummary, the row summary that both the list row and the dialog\'s card mount; only this page mounts those three. When you change what a frame shows, add a dated line to the blue changelog under it: what changed and why.\n\n' + BODY,
    partPage: 'parts-safe',
    rows: rowsFor(pfile, true, PROWS),
  },
  {
    id: 'safe-lifecycle-sandbox',
    name: 'Sandbox',
    note: SANDBOX_NOTE,
    partPage: 'parts-safe',
    rows: rowsFor(sfile, false, SROWS, sById),
  },
];
// the layout lists every page in `pages`; ours replace their earlier copies and go after the others
delete layout.prototypePages;
layout.pages = [...layout.pages.filter((p) => !LC_PAGES.some((q) => q.id === p.id)), ...LC_PAGES];
fs.writeFileSync(lp, JSON.stringify(layout, null, 4) + '\n');
// sources.json
const sp = '/home/user/app/design/sources.json';
const sources = JSON.parse(fs.readFileSync(sp, 'utf8'));
const lcSources = [
  'apps/app/src/modules/safe/components/safeTransactionVoting/safeTransactionVoting.tsx',
  'apps/app/src/modules/safe/utils/safeTransactionUtils/safeTransactionUtils.ts',
  'apps/app/src/modules/workspace/components/workspaceTransactionList/workspaceTransactionListItem.tsx',
  'apps/app/src/modules/workspace/utils/workspaceTransactionUtils/workspaceTransactionUtils.ts',
  'apps/app/src/modules/safe/dialogs/safeTransactionDialog/safeTransactionDialog.tsx',
  'apps/app/src/modules/safe/dialogs/safeCreateTransactionDialog/safeCreateTransactionDialog.tsx',
  'apps/app/src/modules/safe/components/safeExecutionDetails/safeExecutionDetails.tsx',
  'apps/app/src/modules/finance/components/transactionExecutionActions/transactionExecutionActions.tsx',
];
sources.parts.SafeTxLifecycle = { route: '/workspace/[workspaceId]/all/transactions', sources: lcSources };
delete sources.parts.SafeLcSlotStartRejection;
sources.parts.SafeTxLifecycleToday = { route: '/workspace/[workspaceId]/all/transactions', sources: lcSources };
for (const s of sits) for (const f of PONLY.includes(s.id) ? [pfile] : [file, pfile]) sources.parts[f(s.id).replace('.dc.html', '')] = { route: '/workspace/[workspaceId]/all/transactions', sources: lcSources };
sources.parts.SafeTxLifecycleSandbox = { route: '/workspace/[workspaceId]/all/transactions', sources: lcSources };
for (const s of ssits) sources.parts[sfile(s.id).replace('.dc.html', '')] = { route: '/workspace/[workspaceId]/all/transactions', sources: lcSources };
const voting = { sources: ['apps/app/src/modules/safe/components/safeTransactionVoting/**'] };
sources.parts.SafeTxVotingCard = voting;
sources.parts.SafeTxVotingCardToday = voting;
sources.parts.SafeTxVotingCardSandbox = voting;
for (const n of ['SafeFlowTxDialog', 'SafeTransactionFlowDialog', 'SafeFlowReviewContent']) sources.parts[n + 'Today'] = sources.parts[n];
sources.parts.WsListItemSummary = { sources: ['apps/app/src/modules/workspace/components/workspaceListItemSummary/**'] };
sources.parts.SafeTxStepperDialogSandbox = { sources: ['apps/app/src/shared/components/transactionDialog/**', 'apps/app/src/shared/components/transactionStatus/**', 'apps/app/src/modules/safe/dialogs/safeTransactionDialog/**', 'apps/app/src/modules/safe/dialogs/safeCreateTransactionDialog/**'] };
sources.parts.SafePermissionCheckDialog = { sources: ['apps/app/src/modules/governance/dialogs/permissionCheckDialog/**', 'apps/app/src/modules/governance/hooks/usePermissionCheckGuard/**', 'apps/app/src/modules/governance/components/permissionsDefinitionList/**', 'apps/app/src/plugins/multisigPlugin/hooks/useMultisigPermissionCheckVoteSubmission/**'] };
sources.parts.SafeTxStepperDialog = { sources: ['apps/app/src/shared/components/transactionDialog/**', 'apps/app/src/shared/components/transactionStatus/**', 'apps/app/src/modules/safe/dialogs/safeTransactionDialog/**', 'apps/app/src/modules/safe/dialogs/safeCreateTransactionDialog/**'] };
fs.writeFileSync(sp, JSON.stringify(sources, null, 4) + '\n');
console.log(sits.length, 'frames');

// the review list for developers: every difference between "proposed" and "app today", from the same lines as the changelog notes
{
  const ids = ROWS.flatMap(([, i]) => i);
  const own = ids.filter((id) => STEPPER[id]);
  const rest = ids.filter((id) => !STEPPER[id]).map((id) => '#' + NUM[id]);
  const strip = (s) => { const t = s.replace(/^#\d+: /, ''); return t[0].toUpperCase() + t.slice(1); };
  const SURF = [
    ['Sign dialog (replaces "Review Safe transaction")', [
      ['The "Review Safe transaction" dialog is gone. Create, approve, reject and execute open one dialog built on the app\'s standard transaction dialog.', 'every frame'],
      ['Signing a message has three steps: Prepare transaction, Sign message, Submit signature. An onchain transaction keeps the standard steps.', 'every frame'],
      ['The card at the top is the Transactions row header as it is (icon, date line, status tag). A transaction being created shows "Draft" and no date, then its real status once created.', 'every frame'],
      ['The wallet declines: "Rejected by wallet" on the sign step, with "Resend to wallet".', '#4, #27, #40, #41'],
      ['A declined network switch: the standard "Switch network" card, then "Rejected by wallet" on the sign step.', '#28'],
      ['The Safe queue refuses: "Rejected by Safe queue" on Submit signature, with "Retry".', '#7, #30'],
      ['The Safe cannot be read, or the hash check fails: "Unable to prepare transaction" on the first step, with "Retry". For #18 this replaces a disabled Approve.', '#8, #18'],
      ['The transaction can no longer be executed, or was deleted from the Safe queue: "No longer executable" on the first step, with "Retry".', '#43, #55'],
      ['Another transaction took the number while creating: the number updates with no message and the flow continues.', '#5'],
      ['No answer from the Safe queue: Submit signature keeps its spinner while the app checks by itself. After a while Close becomes "Continue in background". No error state and no button to re-check.', '#6, #29'],
      ['An onchain transaction not confirmed in time: the standard warning and "Resend to wallet", which first opens the app\'s "Your previous transaction may still succeed" dialog.', '#47'],
      ['An owner that is a contract approves with an onchain transaction instead of being refused.', '#31'],
      ['The inner action fails on chain: the dialog finishes as normal.', '#42'],
      ['Rejecting when a rejection is already queued: the dialog, titled "Reject transaction", adds your approval to that rejection.', '#44'],
      ['A warning card above the transaction, and a yellow sign button, when the transaction has an incomplete action or runs code from an external contract address. No checkbox.', '#22, #23, #24, #25'],
      ['The other review warnings are removed and nothing replaces them on the page. Two of them blocked approval, and they no longer do.', '#19, #20, #21'],
      ['When the flow finishes, the main button reads "Done" and Close is disabled, as in the standard dialog.', 'every frame'],
    ]],
    ['Eligibility check (new, before any dialog opens)', [
      ['With no wallet connected, Approve, Reject and New transaction connect a wallet and then check eligibility ("Checking permissions"), as voting on a proposal does. An owner goes on to the dialog.', '#14'],
      ['Someone who is not an owner gets "Not eligible to approve" with "Safe ownership: Not an owner of this Safe" and "OK". The sign dialog never opens.', '#32'],
    ]],
    ['Row header', [
      ['The status tag reads "Failed", in red, when the transaction was executed but its actions failed. The app says "Executed". Nothing inside the row changes.', '#42, #51'],
      ['The icon becomes the warning icon, with a tooltip, when the transaction has an incomplete action or runs code from an external contract address.', '#22, #23, #24, #25'],
    ]],
    ['Approval card', [
      ['Approve and Execute are yellow when the transaction has an incomplete action or runs code from an external contract address.', '#22, #23, #24, #25'],
      ['Approve is no longer disabled for a transaction that runs code from an address with no code, or whose code could not be read.', '#23, #24'],
      ['TEMPORARY: the Settings tab also lists what "Verify transaction details" held in the review dialog: Nonce, Safe tx gas, Base gas, Gas price, Gas token, Refund receiver, Domain hash, Message hash, Transaction hash. With a refund, a "Gas refund" line comes first: "Pays up to 0.002 ETH for gas to whoever executes." Parked there so nothing is lost; to be replaced by a proper place.', 'every frame with an approval card; #26 opens on it'],
    ]],
    ['Action array', [
      ['An action that could only be read in part is one more item at the end of the list: its function name if it was read, else "Unknown"; the warning icon with a tooltip; its contract. Inside, "Action is incomplete" with its sentence, above the raw bytes. "Total actions" counts it.', '#22'],
      ['An action that runs code from an external contract address has the warning icon with a tooltip and, inside it, "Runs code from an external contract address" with its sentence. One treatment, whether the address has code, has none, or its code could not be read.', '#23, #24, #25'],
      ['Actions that arrive late show the list\'s loading state, and the app checks again every 2 seconds, 10 times. Only then does it show today\'s "could not be loaded" message.', '#50'],
    ]],
    ['Executed transaction summary', [
      ['"Total actions" shows a spinner with "Loading actions data" while the actions are late.', '#50'],
    ]],
  ];
  const md = [
    '## What "proposed" changes from the app today',
    '',
    'Every difference between the canvas pages "app today" and "proposed" that has been built, by the part of the screen it changes. The frame numbers say where to see it: they are the same on both pages, so the two frames can be opened side by side. This section is written by the generator that writes the frames: do not edit it by hand.',
    '',
    ...SURF.flatMap(([title, items]) => ['### ' + title, '', ...items.map(([text, where]) => '- ' + text + ' (' + where + ')'), '']),
    '### What the app does not have today',
    '',
    'What the frames use that a developer has to add, as far as it has been checked: the wording of the dialogs and of #22, #24, #25, #32 and #50 was compared with the app\'s string file. A full pass over every frame is still to do.',
    '',
    '**Wording that is new:**',
    '',
    '- Step labels: "Sign message", "Submit signature".',
    '- Step states: "Rejected by Safe queue", "No longer executable".',
    '- Create dialog: its title reads "Queue transaction". The wizard button that opens it stays "Create transaction".',
    '- Dialog descriptions: "To queue the transaction, sign the message in your wallet." for create, and "To reject the transaction, sign the message in your wallet." with the same sentence for approve; "To approve the transaction, confirm the onchain transaction in your wallet." and the same sentence for execute and for approve and execute.',
    '- Eligibility dialog: "Not eligible to approve", "Not eligible to reject", "Not eligible to create a transaction", each with "You don’t meet the approval requirements." (or rejection, or transaction creation). The app\'s existing strings with "vote" replaced.',
    '- #22: "Action is incomplete" / "Some of this action’s data is missing, so its effects may not be what you or whoever created it intend."; in the dialog, "This transaction has an incomplete action" / "Some of an action’s data is missing, so its effects may not be what you or whoever created it intend."',
    '- #23, #24, #25: in the dialog, "Runs code from an external contract address" / "This action runs another contract’s code as if it were the Safe’s own."; on the action, "Runs code from an external contract address" with the same sentence.',
    '',
    '**Changes to the shared UI kit:**',
    '',
    '- Dialog footer: a warning style for its main button (it has only the normal and the red one). Used by #22, #23, #24, #25.',
    '- Action header: a tooltip on its warning icon, and the icon shown for an action that is named but flagged. Used by #22, #23, #24, #25.',
    '- Action item: its alert takes the wording of the case (the frames replace "Action had issues with decoding" for #22 to #25), and can show above the decoded view, not only the raw one.',
    '- Executed transaction summary: a loading value for "Total actions" (a spinner with "Loading actions data"). Used by #50.',
    '',
    '**Changes to app components:**',
    '',
    '- Transactions row header: its icon can be the warning icon and can carry a tooltip. Used by #22, #23, #24, #25.',
    '- Safe approval card: Approve and Execute can take the warning style. Used by #22, #23, #24, #25.',
    '- The app keeps what it read of an incomplete action, to show it as an item. Today it discards it. Used by #22.',
    '- TEMPORARY, Safe approval card: its Settings tab takes the transaction\'s fields and hashes from the removed review dialog. This is a stopgap and the wrong home: the tab describes the Safe, these describe one transaction, and an executed transaction has no approval card, so it loses them. The hashes use the kit\'s `HashOutput` and the two addresses `AddressOutput`: short, with the full value and its copy button in the popover. Dropped on purpose, not to be carried over: the "Recommended, especially with a hardware wallet…" card, the "Compare the domain hash and message hash…" line and the hash tool tip. Used by #26 and every transaction with an approval card.',
    '',
    '### Canvas parts',
    '',
    '- New: `SafeTxStepperDialog` (the stepper), `SafePermissionCheckDialog` (the eligibility check), `WsListItemSummary` (the row header, shared by the row and the stepper\'s card).',
    '- Changed: `SafeTxLifecycle` (the proposed page mounts it).',
    '- Frozen copy of the app today: `SafeTxLifecycleToday` and the `SafeLc*` frames. Not to be edited by hand; they catch up from the app.',
    '',
  ].join('\n');
  const wp = '/tmp/claude-0/s/977602602720/scratchpad/safe-tx-wip.md';
  const B = '<!-- changes:start -->', E = '<!-- changes:end -->';
  let w = fs.readFileSync(wp, 'utf8');
  const block = B + '\n' + md + E;
  w = w.includes(B) ? w.slice(0, w.indexOf(B)) + block + w.slice(w.indexOf(E) + E.length) : w.replace(/\s*$/, '\n\n' + block + '\n');
  fs.writeFileSync(wp, w);
}
