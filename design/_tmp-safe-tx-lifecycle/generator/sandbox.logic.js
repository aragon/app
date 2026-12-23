// Safe transaction life cycle (canvas page "Safe transaction life cycle"). One situation of the transaction lifecycle model
// (aragon/safe-tx-lifecycle, model/lifecycle.yaml — the source of truth for which situations exist) rendered two ways:
//   left   the app as it is today: the workspace Transactions page rows (WsTransactions / SafeFlowPage markup: the voting card of
//          safeTransactionVoting.tsx), with Approve / Execute opening SafeFlowTxDialog (safeTransactionDialog) and Reject / New
//          transaction opening SafeTransactionFlowDialog (safeCreateTransactionDialog). Your clicks are the app's own buttons.
//   right  a panel that is NOT app UI: the model state of each transaction (derived from the world below exactly as lifecycle.yaml
//          defines the states), its slot, what the app shows and offers, the gaps between the two, and every transition row of the
//          yaml table for that state — events and other people's actions apply from the panel; refused rows show their refusal.
// Props: situation (an id of SITUATIONS). A situation that opens on a dialog's result says which dialog (dialog), what the wallet,
// service or chain do (outcome), whether the primary action runs once loaded (run), the review warning (alert) and the wallet a viewer
// without one connects (connectAs); there are no tweaks, so every frame shows one situation.
// World: the Safe (owners, threshold, nonce) and its transactions: { id, kind 'transfer' | 'replacement' | 'rejection', nonce, inService,
// removed (deleted from the service), stale (still listed by a stale page), confs [{ who, type 'sig' | 'contract', valid }] (signatures
// the service holds, or held out of band while not in the service), onchain [who] (approveHash), exec { ok, by, viaService }, pending
// { by } (an execution sent, not mined: local to `by`), appPending (your app's own record of an execution it sent) }.
// The app view follows the app's code: safeTransactionUtils.getApprovalReadiness (executed > superseded > below threshold > next nonce >
// waiting), safeTransactionVoting (canAct = !isConnected || isOwner), workspaceTransactionUtils.isExecutable (the row tag).
const ADDR = { nadia: '0x9CB2A4c4d6169507A60086dBDB9616eCFf27D98A', kofi: '0xAC6399087027F972e6D2AB830dC9b33CDa035642', lena: '0x826e7eB63D237333d9063DC74E7Ce8e222B0FC05', tomas: '0x66c9D28BEBeDCe09C0FEd0b1e7f40Cb7d05147ff', yuki: '0x468c11E416411f9D42F031E2a2b3eFa49C8D2d4d', ines: '0xCDC7d3F9b0174765aaf7be715f9C357C663A1C81', dmitri: '0x7331c334835fD8C5D6a351F67a517E6b0F452F63', ops: '0x566805A83e872e67A32d84596b81D16faA7BA6a2' };
const NAME = { nadia: 'nadia.eth', kofi: 'kofi-mensah.eth', lena: 'lenaweber.eth', tomas: 'tomas-ruiz.eth', yuki: 'yuki-sato.eth', ines: 'ines-alvarez.eth', dmitri: 'dmitri.eth', ops: 'Ops Safe (owner contract)' };
const SAFE = '0x515feC2E8F6553948b1D57C14c1243a1405C02e2';
const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
// the token as New transaction shows it (SafeTransactionFlow.dc.html)
const TOKEN_USDC = { symbol: 'USDC', name: 'USD Coin', logo: 'assets/mock/token/usdc.svg', address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', balance: 185000, price: 1, decimals: 6 };
const DOMAIN = '0xb5553de315e0edf504d9150af82dafa5c4667fa618ed0a6f19c69b41166c5510';
const DAY = 24 * 3600000;
const pad = (h) => h.replace(/^0x/, '').toLowerCase().padStart(64, '0');
const CONTENT = {
  transfer: { label: 'Transfer 2,500 USDC to lenaweber.eth', fn: 'transfer', to: USDC, recipient: ADDR.lena, amount: '2500000000', data: '0xa9059cbb' + pad(ADDR.lena) + pad((2500000000).toString(16)) },
  replacement: { label: 'Transfer 1,800 USDC to ines-alvarez.eth (a replacement on the same nonce)', fn: 'transfer', to: USDC, recipient: ADDR.ines, amount: '1800000000', data: '0xa9059cbb' + pad(ADDR.ines) + pad((1800000000).toString(16)) },
  queued: { label: 'Transfer 1,800 USDC to ines-alvarez.eth (queued by kofi-mensah.eth)', fn: 'transfer', to: USDC, recipient: ADDR.ines, amount: '1800000000', data: '0xa9059cbb' + pad(ADDR.ines) + pad((1800000000).toString(16)) },
  other: { label: 'Transfer 400 USDC to ines-alvarez.eth (another transaction, created from New transaction)', fn: 'transfer', to: USDC, recipient: ADDR.ines, amount: '400000000', data: '0xa9059cbb' + pad(ADDR.ines) + pad((400000000).toString(16)) },
  rejection: { label: 'Rejection: an empty call from the Safe to itself', fn: 'Unknown action', to: SAFE, data: '0x' },
};
const hx = (seed) => {
  let out = '';
  for (let i = 0; out.length < 64; i += 1) {
    let h = 2166136261;
    const s = seed + ':' + i;
    for (let j = 0; j < s.length; j += 1) { h ^= s.charCodeAt(j); h = Math.imul(h, 16777619) >>> 0; }
    out += h.toString(16).padStart(8, '0');
  }
  return '0x' + out.slice(0, 64);
};
const sig = (who, extra) => Object.assign({ who, type: 'sig', valid: true }, extra || {});
const T = (o) => Object.assign({ id: 'a', kind: 'transfer', nonce: 12, inService: true, removed: false, stale: false, confs: [], onchain: [], exec: null, pending: null, appPending: null, proposer: 'kofi', proposedBy: null, queuedDays: 2 }, o);
const W = (o) => Object.assign({ owners: ['nadia', 'kofi', 'lena', 'tomas', 'yuki'], threshold: 3, nonce: 12, you: { who: 'nadia', connected: true }, txs: [], history: [], log: [] }, o);
const clone = (x) => JSON.parse(JSON.stringify(x));
const uniq = (a) => a.filter((x, i) => a.indexOf(x) === i);

// ---------------------------------------------------------------- the transition table of lifecycle.yaml, row for row
const TR = [
  { from: 'DRAFT', trigger: 'propose_signed', when: ['below_threshold'], to: 'AWAITING_CONFIRMATIONS', refs: ['E3'] },
  { from: 'DRAFT', trigger: 'propose_signed', when: ['threshold_met'], to: 'AWAITING_EXECUTION', refs: ['E3'] },
  { from: 'DRAFT', trigger: 'propose_nested', when: [], to: 'AWAITING_CONFIRMATIONS', refs: ['E2'] },
  { from: 'DRAFT', trigger: 'approve_hash', when: [], to: 'HASH_APPROVED_ONCHAIN', refs: ['E6'] },
  { from: 'DRAFT', trigger: 'execute', when: ['signatures_held', 'nonce_is_next'], to: 'EXECUTION_PENDING', refs: ['E8'], notes: 'The service never shows the transaction' },
  { from: 'DRAFT', trigger: 'confirm_offchain', rejects: '404 — the service has no transaction with this hash' },
  { from: 'DRAFT', trigger: 'sibling_mined', when: [], to: 'CANCELLED', refs: ['E21'] },
  { from: 'HASH_APPROVED_ONCHAIN', trigger: 'approve_hash', when: [], to: 'HASH_APPROVED_ONCHAIN', refs: ['E11'], notes: 'The state does not change at threshold; the transaction becomes executable directly' },
  { from: 'HASH_APPROVED_ONCHAIN', trigger: 'confirm_offchain', rejects: '404 — the service has no transaction for this hash', refs: ['E11'] },
  { from: 'HASH_APPROVED_ONCHAIN', trigger: 'propose_signed', when: ['below_threshold'], to: 'AWAITING_CONFIRMATIONS', refs: ['E7'], notes: 'The service binds the existing on-chain approvals' },
  { from: 'HASH_APPROVED_ONCHAIN', trigger: 'propose_signed', when: ['threshold_met'], to: 'AWAITING_EXECUTION', refs: ['E7'], notes: 'The service binds the existing on-chain approvals' },
  { from: 'HASH_APPROVED_ONCHAIN', trigger: 'execute', when: ['signatures_held', 'nonce_is_next'], to: 'EXECUTION_PENDING', refs: ['E8'], notes: 'The service never shows the transaction' },
  { from: 'HASH_APPROVED_ONCHAIN', trigger: 'sibling_mined', when: [], to: 'CANCELLED', refs: ['E21'] },
  { from: 'AWAITING_CONFIRMATIONS', trigger: 'confirm_offchain', when: ['below_threshold'], to: 'AWAITING_CONFIRMATIONS', refs: ['E9'] },
  { from: 'AWAITING_CONFIRMATIONS', trigger: 'confirm_offchain', when: ['threshold_met'], to: 'AWAITING_EXECUTION', refs: ['E10'] },
  { from: 'AWAITING_CONFIRMATIONS', trigger: 'approve_hash', when: ['below_threshold'], to: 'AWAITING_CONFIRMATIONS', refs: [] },
  { from: 'AWAITING_CONFIRMATIONS', trigger: 'approve_hash', when: ['threshold_met'], to: 'AWAITING_EXECUTION', refs: ['E10'] },
  { from: 'AWAITING_CONFIRMATIONS', trigger: 'propose_signed', rejects: '409 — the service already holds a transaction with this hash' },
  { from: 'AWAITING_CONFIRMATIONS', trigger: 'threshold_lowered', when: ['threshold_met'], to: 'AWAITING_EXECUTION', refs: ['E14'] },
  { from: 'AWAITING_CONFIRMATIONS', trigger: 'execute', when: ['caller_completes_threshold', 'nonce_is_next'], to: 'EXECUTION_PENDING', refs: ['E16'] },
  { from: 'AWAITING_CONFIRMATIONS', trigger: 'delete', when: [], to: 'REMOVED_FROM_SERVICE', refs: ['E23'] },
  { from: 'AWAITING_CONFIRMATIONS', trigger: 'sibling_mined', when: [], to: 'CANCELLED', refs: ['E21'] },
  { from: 'AWAITING_EXECUTION', trigger: 'confirm_offchain', when: [], to: 'AWAITING_EXECUTION', refs: ['E12'], notes: 'No upper bound on confirmations is checked by the service' },
  { from: 'AWAITING_EXECUTION', trigger: 'approve_hash', when: [], to: 'AWAITING_EXECUTION', refs: ['E12'] },
  { from: 'AWAITING_EXECUTION', trigger: 'propose_signed', rejects: '409 — the service already holds a transaction with this hash' },
  { from: 'AWAITING_EXECUTION', trigger: 'owner_removed', when: ['below_threshold'], to: 'AWAITING_CONFIRMATIONS', refs: ['E13'] },
  { from: 'AWAITING_EXECUTION', trigger: 'threshold_raised', when: ['below_threshold'], to: 'AWAITING_CONFIRMATIONS', refs: ['E13'] },
  { from: 'AWAITING_EXECUTION', trigger: 'execute', when: ['nonce_is_next'], to: 'EXECUTION_PENDING', refs: ['E15'] },
  { from: 'AWAITING_EXECUTION', trigger: 'delete', when: [], to: 'REMOVED_FROM_SERVICE', refs: ['E23'] },
  { from: 'AWAITING_EXECUTION', trigger: 'sibling_mined', when: [], to: 'CANCELLED', refs: ['E21'] },
  { from: 'EXECUTION_PENDING', trigger: 'mined_success', when: [], to: 'SUCCESS', refs: ['E17'] },
  { from: 'EXECUTION_PENDING', trigger: 'mined_failure', when: [], to: 'FAILED', refs: ['E18'] },
  { from: 'EXECUTION_PENDING', trigger: 'reverted', when: [], to: '@resume', refs: ['E19'] },
  { from: 'EXECUTION_PENDING', trigger: 'dropped', when: [], to: '@resume', refs: ['E19'] },
  { from: 'EXECUTION_PENDING', trigger: 'sibling_mined', when: [], to: 'CANCELLED', refs: ['E21'] },
  { from: 'REMOVED_FROM_SERVICE', trigger: 'propose_signed', when: ['below_threshold'], to: 'AWAITING_CONFIRMATIONS', refs: ['E25'], notes: 'Same hash, new row; earlier off-chain confirmations must be re-submitted; on-chain approvals are bound again' },
  { from: 'REMOVED_FROM_SERVICE', trigger: 'propose_signed', when: ['threshold_met'], to: 'AWAITING_EXECUTION', refs: ['E25'], notes: 'Same hash, new row; earlier off-chain confirmations must be re-submitted; on-chain approvals are bound again' },
  { from: 'REMOVED_FROM_SERVICE', trigger: 'execute', when: ['signatures_held', 'nonce_is_next'], to: 'EXECUTION_PENDING', refs: ['E26'], notes: 'Requires a copy of the data and signatures made before deletion' },
  { from: 'REMOVED_FROM_SERVICE', trigger: 'confirm_offchain', rejects: '404 — the service has no transaction with this hash' },
  { from: 'REMOVED_FROM_SERVICE', trigger: 'sibling_mined', when: [], to: 'CANCELLED', refs: ['E21'] },
  { from: 'SUCCESS', trigger: 'reorg', when: [], to: '@resume', refs: ['E27'] },
  { from: 'FAILED', trigger: 'reorg', when: [], to: '@resume', refs: ['E27'] },
  { from: 'CANCELLED', trigger: 'reorg', when: [], to: '@resume', refs: ['E27'] },
  { from: 'CANCELLED', trigger: 'delete', when: [], to: 'CANCELLED', refs: ['E23'], notes: 'Deletion requires only "not executed" (HTTP 204)' },
  { from: 'SUCCESS', trigger: 'execute', rejects: 'Reverts — the contract hashes with the current nonce, so the signatures no longer verify (GS026), or fewer than threshold signatures are supplied (GS020)' },
  { from: 'FAILED', trigger: 'execute', rejects: 'Reverts — the contract hashes with the current nonce, so the signatures no longer verify (GS026), or fewer than threshold signatures are supplied (GS020)' },
  { from: 'CANCELLED', trigger: 'execute', rejects: 'Reverts — the contract hashes with the current nonce, so the signatures no longer verify (GS026), or fewer than threshold signatures are supplied (GS020)' },
  { from: 'SUCCESS', trigger: 'confirm_offchain', rejects: 'Service refuses confirmations on executed transactions (HTTP 422)' },
  { from: 'FAILED', trigger: 'confirm_offchain', rejects: 'Service refuses confirmations on executed transactions (HTTP 422)' },
  { from: 'SUCCESS', trigger: 'delete', rejects: 'Service refuses to delete executed transactions (HTTP 422)' },
  { from: 'FAILED', trigger: 'delete', rejects: 'Service refuses to delete executed transactions (HTTP 422)' },
  { from: 'CANCELLED', trigger: 'propose_signed', rejects: 'Service refuses proposals with a nonce below the Safe\'s nonce (HTTP 422)' },
];
const STATES = {
  DRAFT: ['local only', 'Fields and nonce chosen, safeTxHash computable, nothing shared. Signatures may already exist out of band.'],
  HASH_APPROVED_ONCHAIN: ['body unknown to service', 'At least one owner called approveHash(safeTxHash) but the service has no transaction for the hash. A later proposal binds the approvals.'],
  AWAITING_CONFIRMATIONS: ['confirmations below threshold', 'In the service, confirmations held by the service < threshold. Includes zero confirmations (proposal by a delegate or a nested owner).'],
  AWAITING_EXECUTION: ['confirmations at or above threshold', 'In the service, confirmations held by the service ≥ threshold, not mined. Executable only if tx.nonce == Safe.nonce and those confirmations still validate on chain.'],
  EXECUTION_PENDING: ['client-local, not mined', 'An Ethereum transaction calling execTransaction was submitted but not mined. Local to the submitting client — not a shared state.'],
  SUCCESS: ['mined, ExecutionSuccess', 'Mined; inner call succeeded; ExecutionSuccess; Safe nonce incremented. If the service holds the transaction: txHash set, failed = false.'],
  FAILED: ['mined, ExecutionFailure', 'Mined; inner call failed; ExecutionFailure. The nonce is still consumed and the refund is still paid. If the service holds the transaction: failed = true.'],
  CANCELLED: ['nonce used by another tx', 'Not executed and Safe.nonce > tx.nonce: another transaction with the same nonce was mined. It can never execute. The service keeps the row but drops it from the queue.'],
  REMOVED_FROM_SERVICE: ['signatures still valid', 'Row deleted from the service. Not terminal and not a revocation: the data and every signature already produced stay valid on-chain.'],
};
const TRIGGER_LABEL = {
  propose_signed: 'propose_signed', propose_nested: 'propose_nested', confirm_offchain: 'confirm_offchain', approve_hash: 'approve_hash', execute: 'execute', delete: 'delete',
  sibling_mined: 'event sibling_mined', owner_removed: 'event owner_removed', threshold_raised: 'event threshold_raised', threshold_lowered: 'event threshold_lowered',
  mined_success: 'event mined_success', mined_failure: 'event mined_failure', reverted: 'event reverted', dropped: 'event dropped', reorg: 'event reorg',
};

// ---------------------------------------------------------------- the situations (one frame each on the life cycle page)
const SITUATIONS = [
  { id: 'draft', base: null, vary: [], differs: "Built in your browser, not yet in the Safe queue; no approvals (0 of 3).", openCreate: true, title: "Built but not yet sent to the Safe — DRAFT", focus: 'a', summary: "You built a transfer of 2,500 USDC to lenaweber.eth on the \"Create transaction\" page. It exists only in your browser: none of the other 4 owners can see it, and the Safe's Transactions list does not have it. The app saves no drafts, so closing the page (its X) loses it. Create transaction opens the \"Create Safe transaction\" dialog; its Sign and create signs it and sends it to the Safe queue, where all 5 owners see it waiting for approvals (AWAITING_CONFIRMATIONS, yours is the first of the 3 needed: 1 of 3); Done then goes to the Transactions list.",
    build: () => W({ txs: [T({ inService: false, proposer: 'nadia' })] }) },
  { id: 'draftThreshold1', base: "draft", vary: ["safe"], differs: "The Safe needs only 1 approval of its 5 owners instead of 3.", openCreate: true, title: "Your approval alone is enough — DRAFT", focus: 'a', summary: "The same draft, but this Safe needs only 1 approval of its 5 owners. Your signature on Sign and create (in the \"Create Safe transaction\" dialog that Create transaction opens) is that approval, so the transfer goes straight to ready to execute (AWAITING_EXECUTION), and the dialog then says it can be executed from the Transactions list: a second step, where Safe{Wallet} executes in one. Before you sign, the screen is the same as the other draft, and the dialog's intro still says it waits for \"the other owners' approvals\", which is wrong for this Safe: none of the other 4 owners needs to approve.",
    build: () => W({ threshold: 1, txs: [T({ inService: false, proposer: 'nadia' })] }) },
  { id: 'hashApproved', base: "draft", vary: ["lives","confirmations"], differs: "kofi-mensah.eth approved this exact transfer on chain before anyone proposed it: 1 of 3 approvals, outside the Safe queue.", openCreate: true, title: "An owner approved it on chain before it was proposed — HASH_APPROVED_ONCHAIN", focus: 'a', summary: "kofi-mensah.eth approved a 2,500 USDC transfer to lenaweber.eth directly on chain, but nobody put it in the Safe queue. The app reads only that queue, so its list is empty and nothing tells you an approval is waiting. The frame opens on the \"Create transaction\" page with the same transfer built; neither this page nor the \"Create Safe transaction\" dialog that Create transaction opens hints at the approval of kofi-mensah.eth. If you Sign and create exactly this transfer (same amount, recipient and number 12), the Safe service picks up that approval: with yours that makes 2 of the 3 needed, so it is not ready to execute yet and waits for one more owner's approval.",
    build: () => W({ txs: [T({ inService: false, onchain: ['kofi'], proposer: 'kofi' })] }) },
  { id: 'removed', base: "draft", vary: ["lives","confirmations"], differs: "kofi-mensah.eth proposed it with their approval (1 of 3), then deleted it from the Safe queue; the approval stays valid.", title: "Deleted from the Safe queue — REMOVED_FROM_SERVICE", focus: 'a', summary: "kofi-mensah.eth proposed the transfer with their approval (1 of the 3 needed), then deleted it from the Safe queue, outside the Aragon App (the app has no delete). The app shows an empty list, the same as a Safe with no transactions: that empty list is this state. Deleting does not cancel it: the approval of kofi-mensah.eth stays valid. It comes back at 1 of 3 if someone proposes exactly the same transfer on number 12 (still 2 approvals short), and it is cancelled for good once any other transaction runs on number 12. The next frame shows a page that loaded before the deletion.",
    build: () => W({ txs: [T({ inService: false, removed: true, confs: [sig('kofi')], proposer: 'kofi' })] }) },
  { id: 'removedStale', base: "draft", vary: ["lives","confirmations","page"], differs: "kofi-mensah.eth proposed it with their approval (1 of 3), then deleted it from the Safe queue after your page loaded; the approval stays valid.", openSign: true, title: "Deleted while your page was open — REMOVED_FROM_SERVICE", focus: 'a', summary: "kofi-mensah.eth deleted the transfer after your page loaded, so the list still shows it as active and ready to approve: nothing on the card shows the deletion. The frame opens on what happens when you click Approve transaction: the \"Review Safe transaction\" dialog reads the queue again and fails with \"This Safe transaction is no longer available from the service.\" Within 30 seconds the voting card disappears; the row stays until Aragon's backend refreshes its copy of the queue, usually within a few minutes. The approval of kofi-mensah.eth (1 of 3) stays valid, as in the frame before.",
    build: () => W({ txs: [T({ inService: false, removed: true, stale: true, confs: [sig('kofi')], proposer: 'kofi' })] }) },
  { id: 'acDelegate', base: "acSign", vary: ["confirmations"], differs: "Proposed by dmitri.eth, a delegate of kofi-mensah.eth, who cannot approve; 0 of 3 approvals.", title: "Proposed by a delegate so there are no approvals — AWAITING_CONFIRMATIONS", focus: 'a', summary: "dmitri.eth proposed the transfer on behalf of owner kofi-mensah.eth. A delegate may propose but not approve, so the transfer has none of the 3 approvals it needs. The app does not show who proposed a transaction: the card looks like any transaction with no approvals. Approve transaction adds yours (1 of 3); Reject transaction is also offered.",
    build: () => W({ txs: [T({ proposer: 'kofi', proposedBy: 'dmitri' })] }) },
  { id: 'acSign', base: null, vary: [], differs: "In the Safe queue, proposed and approved by kofi-mensah.eth; 1 of 3 approvals, yours would make 2, one more needed after it.", title: "You are eligible to approve it — AWAITING_CONFIRMATIONS", focus: 'a', summary: "kofi-mensah.eth proposed the transfer and approved it (Votes tab lists them): 1 of the 3 approvals needed. Approve transaction adds yours, making 2 of 3. The transfer is then not yet ready to execute: it keeps waiting for one more approval, from lenaweber.eth, tomas-ruiz.eth or yuki-sato.eth, and your button reads Approved.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'acLast', base: "acSign", vary: ["confirmations"], differs: "lenaweber.eth has also approved: 2 of 3, so your approval is the last one needed.", title: "You are eligible to approve and execute it at the same time — AWAITING_CONFIRMATIONS", focus: 'a', summary: "kofi-mensah.eth proposed and approved the transfer and lenaweber.eth approved it: 2 of the 3 needed. Your approval completes it. The app offers Approve transaction; after you approve, the dialog ends with \"Your approval was added\", and you open it again to Execute: two wallet steps. The Safe would accept both in one transaction, because the owner who sends the execution counts as approving.",
    build: () => W({ txs: [T({ confs: [sig('kofi'), sig('lena')] })] }) },
  { id: 'acApproved', base: "acSign", vary: ["confirmations","wallet"], differs: "You proposed and approved it; 1 of 3 approvals, two more needed from the other four owners.", title: "You approved and waiting for others — AWAITING_CONFIRMATIONS", focus: 'a', summary: "You proposed the transfer, and signing the proposal counted as your approval: 1 of the 3 needed. Your button reads Approved and is disabled; two more approvals are needed, from any of kofi-mensah.eth, lenaweber.eth, tomas-ruiz.eth and yuki-sato.eth. Reject transaction is still offered.",
    build: () => W({ txs: [T({ confs: [sig('nadia')], proposer: 'nadia' })] }) },
  { id: 'acNonOwner', base: "acSign", vary: ["wallet"], differs: "Connected as dmitri.eth, not an owner; kofi-mensah.eth's approval (1 of 3) as in the reference.", title: "Viewed by a wallet that is not an owner — AWAITING_CONFIRMATIONS", focus: 'a', summary: "kofi-mensah.eth has approved (1 of the 3 needed). You are connected as dmitri.eth, who is not an owner. Only owners can approve, so the app shows the card without Approve or Reject, and does not say why. (This prototype has no app header, so the connected wallet shows only in this panel.)",
    build: () => W({ you: { who: 'dmitri', connected: true }, txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'acDisconnected', base: "acSign", vary: ["wallet"], differs: "No wallet connected; kofi-mensah.eth's approval (1 of 3) as in the reference.", title: "No wallet connected — AWAITING_CONFIRMATIONS", focus: 'a', summary: "kofi-mensah.eth has approved (1 of the 3 needed). With no wallet connected the app cannot tell whether you are an owner, so it shows Approve and Reject anyway: the screen is the same as for a connected owner. The dialog's button asks you to connect a wallet, and the dialog opens again afterwards. An owner can then approve; anyone else gets \"The connected wallet is not a current Safe owner.\" (the frame \"You connected a wallet that is not an owner\" shows the second).",
    build: () => W({ you: { who: 'nadia', connected: false }, txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'acOnchain', base: "acSign", vary: ["confirmations"], differs: "Proposed by dmitri.eth for kofi-mensah.eth, who then approved with an on-chain transaction, not a signature; 1 of 3 approvals.", title: "An owner approved it on chain — AWAITING_CONFIRMATIONS", focus: 'a', summary: "dmitri.eth proposed the transfer for kofi-mensah.eth (no approval), then kofi-mensah.eth approved it with an on-chain transaction instead of a signature. The Safe service counts that as their approval: 1 of the 3 needed. The app shows it exactly like a signed approval (Votes tab): nothing says it was made on chain. Approve transaction adds yours (2 of 3).",
    build: () => W({ txs: [T({ onchain: ['kofi'], proposer: 'kofi', proposedBy: 'dmitri' })] }) },
  { id: 'acThresholdRaised', base: "acSign", vary: ["confirmations","safe"], differs: "kofi-mensah.eth, lenaweber.eth and tomas-ruiz.eth approved, then the Safe raised its requirement from 3 to 4; 3 of 4 approvals.", title: "The Safe now needs 4 approvals instead of 3 — AWAITING_CONFIRMATIONS", focus: 'a', summary: "kofi-mensah.eth, lenaweber.eth and tomas-ruiz.eth approved, which was enough when the Safe needed 3. Another Safe transaction then raised the requirement to 4, so the transfer is back to waiting for approvals. The app gives no sign the requirement changed: the card shows \"Approval not reached, 3 of 5 members\" like any transfer short of an approval. Your approval is the fourth and last one needed; then it is ready to execute.",
    build: () => W({ threshold: 4, txs: [T({ confs: [sig('kofi'), sig('lena'), sig('tomas')] })], log: ['event threshold_raised: 3 → 4 (E13): AWAITING_EXECUTION → AWAITING_CONFIRMATIONS'] }) },
  { id: 'acOwnerRemoved', base: "acSign", vary: ["confirmations","safe"], differs: "lenaweber.eth was removed as an owner and their approval dropped; the Safe now has 4 owners, and kofi-mensah.eth and tomas-ruiz.eth hold 2 of 3 approvals.", title: "An owner who approved it was removed — AWAITING_CONFIRMATIONS", focus: 'a', summary: "kofi-mensah.eth, lenaweber.eth and tomas-ruiz.eth had approved (3 of 3). Another Safe transaction then removed lenaweber.eth as an owner, leaving 4 owners, and the Safe service deleted that approval: 2 of the 3 needed. The app shows it like any transfer missing one approval (the Votes tab lists only kofi-mensah.eth and tomas-ruiz.eth), with no sign an approval was lost. Approve transaction adds yours and makes it ready to execute.",
    build: () => W({ owners: ['nadia', 'kofi', 'tomas', 'yuki'], txs: [T({ confs: [sig('kofi'), sig('tomas')] })], log: ['event owner_removed: lenaweber.eth (E13): their confirmation is dropped; AWAITING_EXECUTION → AWAITING_CONFIRMATIONS'] }) },
  { id: 'aeReady', base: null, vary: [], differs: "In the Safe queue as number 12, next in line; 3 of 3 approvals: yours, kofi-mensah.eth's and lenaweber.eth's.", title: "You are eligible to execute it — AWAITING_EXECUTION", focus: 'a', summary: "You, kofi-mensah.eth and lenaweber.eth approved (the 3 the Safe needs), and this transfer is the Safe's next transaction (number 12). The row is tagged Executable and offers Execute Safe transaction, plus Reject transaction. Execute sends it on chain; the row \"What can go wrong when you execute\" shows the dialog's other results.",
    build: () => W({ txs: [T({ confs: [sig('kofi'), sig('nadia'), sig('lena')] })] }) },
  { id: 'aeNotConfirmed', base: "aeReady", vary: ["confirmations","wallet"], differs: "The 3 approvals are kofi-mensah.eth's, lenaweber.eth's and tomas-ruiz.eth's; you have not approved.", title: "Others approved it and you are eligible to execute it — AWAITING_EXECUTION", focus: 'a', summary: "kofi-mensah.eth, lenaweber.eth and tomas-ruiz.eth approved (Votes tab), which is the 3 the Safe needs. You have not approved. The app no longer offers Approve: you can execute or reject. The Safe would still accept your approval as a fourth one, but the app has no button for it.",
    build: () => W({ txs: [T({ confs: [sig('kofi'), sig('lena'), sig('tomas')] })] }) },
  { id: 'aeWaiting', base: "aeReady", vary: ["nonce","slot"], differs: "It is number 13, waiting behind number 12, another transfer in the Safe queue that does not yet have its 3 approvals.", title: "Approved, but waiting behind an earlier transaction — AWAITING_EXECUTION", focus: 'a', summary: "A Safe runs its transactions strictly in order. This transfer is number 13 and has its 3 approvals, but number 12 (another transfer, collapsed above, not yet fully approved) must run first. The app disables Execute with \"This transaction is queued behind nonce 12.\", while the row is still tagged Executable and its details say \"Likely to succeed\". Number 13 can run once something is executed on number 12: that transfer once it has its 3 approvals, or a rejection, which also needs 3 approvals.",
    build: () => W({ txs: [T({ id: 'b', kind: 'queued', nonce: 12, confs: [sig('kofi')], queuedDays: 3 }), T({ nonce: 13, confs: [sig('kofi'), sig('nadia'), sig('lena')] })] }) },
  { id: 'aeBlockedEmpty', base: "aeReady", vary: ["nonce","slot"], differs: "It is number 13, and the Safe queue holds nothing for number 12 before it.", title: "Approved, but the transaction before it does not exist — AWAITING_EXECUTION", focus: 'a', summary: "This transfer has its 3 approvals but is number 13, and nobody has created a number 12. The Safe runs transactions in order, so it cannot run until a number 12 is created, gets 3 approvals and is executed (a rejection, which also needs 3 approvals, works too). The app disables Execute with \"This transaction is queued behind nonce 12.\", which suggests a number 12 is waiting when the list has none, and the row is still tagged Executable.",
    build: () => W({ txs: [T({ nonce: 13, confs: [sig('kofi'), sig('nadia'), sig('lena')] })] }) },
  { id: 'aeNonOwner', base: "aeReady", vary: ["confirmations","wallet"], differs: "Viewed by dmitri.eth, a wallet that is not an owner; the 3 approvals are kofi-mensah.eth's, lenaweber.eth's and tomas-ruiz.eth's.", title: "Approved, and viewed by a wallet that is not an owner — AWAITING_EXECUTION", focus: 'a', summary: "You are connected as dmitri.eth, a wallet that is not an owner. The transfer has its 3 approvals (kofi-mensah.eth, lenaweber.eth and tomas-ruiz.eth) and is next, and the Safe lets anyone execute it, but the app shows no Execute and no Reject to a non-owner, without saying why, while the row is still tagged Executable. (This prototype has no app header, so the connected wallet shows only in this panel.)",
    build: () => W({ you: { who: 'dmitri', connected: true }, txs: [T({ confs: [sig('kofi'), sig('lena'), sig('tomas')] })] }) },
  { id: 'aeThresholdLowered', base: "aeReady", vary: ["confirmations","safe","wallet"], differs: "The Safe now needs only 2 approvals instead of 3; kofi-mensah.eth's and lenaweber.eth's are enough, and you have not approved.", title: "The Safe now needs 2 approvals instead of 3 — AWAITING_EXECUTION", focus: 'a', summary: "kofi-mensah.eth and lenaweber.eth approved when the Safe needed 3. Another Safe transaction then lowered the requirement to 2, so their 2 approvals are enough and the transfer is ready to execute: the row is tagged Executable and you see Execute Safe transaction. You have not approved. Nothing in the app says the requirement changed.",
    build: () => W({ threshold: 2, txs: [T({ confs: [sig('kofi'), sig('lena')] })], log: ['event threshold_lowered: 3 → 2 (E14): AWAITING_CONFIRMATIONS → AWAITING_EXECUTION'] }) },
  { id: 'aeContractSig', base: "aeReady", vary: ["confirmations","safe","wallet"], differs: "Ops Safe, another Safe, replaces lenaweber.eth as owner; its approval no longer counts after it changed its own owners, so only 2 of 3 are valid, and you have not approved.", title: "Ops Safe changed its own owners, so its approval no longer counts — AWAITING_EXECUTION", focus: 'a', summary: "One owner is another Safe, Ops Safe, in place of lenaweber.eth. Ops Safe, kofi-mensah.eth and tomas-ruiz.eth approved the transfer, and the Safe service checked each approval once, when it was given; Ops Safe has since changed its own owners, so its approval no longer counts on chain and only 2 of the 3 needed are valid. Neither the service nor the app knows: the Votes tab lists three approvals, the row is tagged Executable and the simulation says \"Likely to succeed\" (it does not check approvals). Only on Execute Safe transaction (Breakdown tab) does the app's last check fail: it sends nothing and says \"The Safe transaction could not be executed.\" One more valid approval, such as yours or yuki-sato.eth's, would make it executable; the life cycle model has no event for this yet.",
    build: () => W({ owners: ['nadia', 'kofi', 'ops', 'tomas', 'yuki'], txs: [T({ confs: [sig('kofi'), sig('ops', { type: 'contract', valid: false }), sig('tomas')] })] }) },
  { id: 'pending', base: null, vary: [], differs: "Sent from your wallet and waiting for a block; 3 of 3 approvals (kofi-mensah.eth, nadia.eth, lenaweber.eth) in the Safe queue.", openSign: true, title: "You sent the execution — EXECUTION_PENDING", focus: 'a', summary: "You clicked Execute with 3 of 3 approvals (kofi-mensah.eth, nadia.eth, lenaweber.eth) and your wallet sent the transaction, but it is not in a block yet. Only your browser knows: the list and the card look exactly as before. The frame opens on the \"Review Safe transaction\" dialog, the only place the app shows it: Re-check instead of sending again. Pick in this panel what the chain does next (succeeds, fails, reverts, is dropped, or another transaction on number 12 runs first), then click Re-check.",
    build: () => W({ txs: [T({ confs: [sig('kofi'), sig('nadia'), sig('lena')], pending: { by: 'nadia' }, appPending: 'pending' })] }) },
  { id: 'pendingOther', base: "pending", vary: ["execution"], differs: "kofi-mensah.eth, not you, sent the execution from their own wallet; it is waiting for a block.", title: "Another owner sent the execution — EXECUTION_PENDING", focus: 'a', summary: "The transfer has 3 of 3 approvals (kofi-mensah.eth, nadia.eth, lenaweber.eth), and kofi-mensah.eth sent the execution from their own wallet; it is waiting for a block. Only their wallet knows, so your app looks exactly like ready to execute and offers Execute. If you execute too and theirs lands first, yours fails and you pay the fee for nothing. (The prototype keeps one pending execution per transaction, so executing here replaces the one kofi-mensah.eth sent.)",
    build: () => W({ txs: [T({ confs: [sig('kofi'), sig('nadia'), sig('lena')], pending: { by: 'kofi' } })] }) },
  { id: 'success', base: null, vary: [], differs: "Executed on chain and recorded by the Safe service: 2,500 USDC reached lenaweber.eth with 3 of 3 approvals (kofi-mensah.eth, nadia.eth, lenaweber.eth).", title: "Executed — SUCCESS", focus: 'a', summary: "kofi-mensah.eth executed the transfer with 3 of 3 approvals (kofi-mensah.eth, nadia.eth, lenaweber.eth) and it went through: 2,500 USDC was sent to lenaweber.eth. The row is tagged Executed and shows who executed it, when, and the transaction hash; the approval card and its buttons are gone. Number 12 is used, so the next transaction is number 13.",
    build: () => W({ nonce: 13, txs: [T({ confs: [sig('kofi'), sig('nadia'), sig('lena')], exec: { ok: true, by: 'kofi', viaService: true } })] }) },
  { id: 'failed', base: "success", vary: ["execution"], differs: "Executed on chain with 3 of 3 approvals, but the transfer inside failed: no USDC moved, and number 12 is used up.", title: "Executed, but the transfer failed — FAILED", focus: 'a', summary: "kofi-mensah.eth executed the transfer with 3 of 3 approvals and it went on chain, but the transfer inside failed, so no USDC moved. Number 12 is used anyway: it cannot be retried, a new transaction is needed, and it will need 3 approvals again. The app shows it exactly like a success, tagged Executed, with nothing saying it failed. (This can only happen when the transaction sets a gas limit or gas price, which the app never does itself, or on a Safe older than version 1.3.0.)",
    build: () => W({ nonce: 13, txs: [T({ confs: [sig('kofi'), sig('nadia'), sig('lena')], exec: { ok: false, by: 'kofi', viaService: true } })] }) },
  { id: 'cancelledReplaced', base: "success", vary: ["lives","confirmations","slot","execution","wallet"], differs: "Never executed: with 1 of 3 approvals (kofi-mensah.eth, not you), another transfer on number 12 (1,800 USDC to ines-alvarez.eth) was executed instead, so this one can never run; the Safe service keeps it, unexecuted.", title: "Replaced by another transaction — CANCELLED", focus: 'a', summary: "Your transfer (2,500 USDC to lenaweber.eth) had 1 of 3 approvals (kofi-mensah.eth) when the owners gave 3 approvals to a different transfer on the same number 12 (1,800 USDC to ines-alvarez.eth) and executed it. Only one transaction can use a number, so yours can never run. The app shows no trace: your transfer disappears from the list and only the other one is listed, as Executed. (Safe{Wallet}, Safe's own app, calls this \"replaced\".)",
    build: () => W({ nonce: 13, txs: [T({ confs: [sig('kofi')] }), T({ id: 'b', kind: 'replacement', confs: [sig('kofi'), sig('lena'), sig('tomas')], exec: { ok: true, by: 'lena', viaService: true }, queuedDays: 1 })] }) },
  { id: 'cancelledRejected', base: "success", vary: ["lives","confirmations","slot","execution","wallet"], differs: "Never executed: with 1 of 3 approvals (kofi-mensah.eth, not you), a rejection was executed on number 12 instead, so the transfer can never run; the Safe service keeps it, unexecuted.", title: "Cancelled by a rejection — CANCELLED", focus: 'a', summary: "The owners rejected the 2,500 USDC transfer while it had 1 of 3 approvals (kofi-mensah.eth): a rejection, an empty transaction on the same number 12, got its 3 approvals and was executed, so the transfer can never run. The transfer disappears from the list; the only row left is the rejection (\"Onchain rejection\"), tagged Executed. Nothing in the app says the transfer was cancelled. (Safe{Wallet} calls this \"rejected\".)",
    build: () => W({ nonce: 13, txs: [T({ confs: [sig('kofi')] }), T({ id: 'r', kind: 'rejection', confs: [sig('nadia'), sig('lena'), sig('tomas')], exec: { ok: true, by: 'nadia', viaService: true }, proposer: 'nadia', queuedDays: 1 })] }) },
  { id: 'outside', base: "success", vary: ["lives"], differs: "Signed and executed with 3 of 3 approvals outside the Safe queue: only the chain knows it, the Safe queue has no record of it.", title: "Executed without the Safe queue and actions come late — SUCCESS", focus: 'a', summary: "You, kofi-mensah.eth and lenaweber.eth signed this transfer among yourselves, without the Safe's shared queue, and kofi-mensah.eth executed it with those 3 of 3 approvals. Aragon reads every execution of the Safe from the chain, so it is listed as Executed right away. But Aragon has no record of the transaction itself yet, so the row has no number (no NCS-12), Total actions is empty, and the actions show an error. Aragon then fetches it from the Safe's history in a background job. After that, reopening the row or returning to the tab shows the transfer, and the number appears once the list reloads; the row then looks like #49.",
    build: () => W({ nonce: 13, txs: [T({ inService: false, confs: [sig('kofi'), sig('nadia'), sig('lena')], exec: { ok: true, by: 'kofi', viaService: false } })] }) },
  { id: 'slotRejectionQueued', base: null, vary: [], differs: "In the Safe queue: your transfer with 1 of 3 approvals (kofi-mensah.eth) and lenaweber.eth's rejection of it with 1 of 3, competing for number 12.", title: "Another owner proposed a rejection — AWAITING_CONFIRMATIONS", focus: 'a', summary: "lenaweber.eth started a rejection of the transfer: an empty transaction on the same number 12. The transfer has 1 of 3 approvals (kofi-mensah.eth) and the rejection 1 of 3; both wait for approvals, and only one can ever run. The app shows the orange \"A rejection of this transaction is queued\" alert and a second \"Onchain rejection\" row; to support the rejection, approve that row. App bug: Reject transaction on the transfer tries to create the same rejection again, the Safe service refuses the duplicate, and the dialog stays on \"The result is not confirmed yet\".",
    build: () => W({ txs: [T({ confs: [sig('kofi')] }), T({ id: 'r', kind: 'rejection', confs: [sig('lena')], proposer: 'lena', queuedDays: 1 })] }) },
  { id: 'slotRejectionReady', base: "slotRejectionQueued", vary: ["confirmations","slot","wallet"], differs: "tomas-ruiz.eth and you approved lenaweber.eth's rejection: it has 3 of 3 approvals and can be executed, while the transfer stays at 1 of 3.", title: "The rejection is ready to execute — AWAITING_EXECUTION", focus: 'r', summary: "lenaweber.eth started the rejection, and tomas-ruiz.eth and you approved it: 3 of 3. The frame opens on the rejection's row, which offers Execute Safe transaction; the transfer above stays at 1 of 3 (kofi-mensah.eth) and, once expanded, warns that a rejection is queued and offers Approve. Once the rejection is executed and in a block, the transfer can never run (CANCELLED) and the app drops it from the list.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] }), T({ id: 'r', kind: 'rejection', confs: [sig('lena'), sig('tomas'), sig('nadia')], proposer: 'lena', queuedDays: 1 })] }) },
  { id: 'slotReplacement', base: "slotRejectionQueued", vary: ["slot"], differs: "The competitor on number 12 is another transfer (1,800 USDC to ines-alvarez.eth, 1 of 3) created by lenaweber.eth, not a rejection.", title: "Another transaction was proposed on the same number — AWAITING_CONFIRMATIONS", focus: 'a', summary: "Two transfers wait on number 12: yours (2,500 USDC to lenaweber.eth) and one lenaweber.eth created in Safe{Wallet} (1,800 USDC to ines-alvarez.eth), each with 1 of 3 approvals. Only one can ever run; whichever gets 3 approvals and is executed first cancels the other. The app lists both as separate Active rows with the same title, NCS-12, and gives no sign they compete. (The Aragon App itself cannot create this: it always puts a new transaction on the next free number.)",
    build: () => W({ txs: [T({ confs: [sig('kofi')] }), T({ id: 'b', kind: 'replacement', confs: [sig('lena')], proposer: 'lena', queuedDays: 1 })] }) },
  { id: 'slotRejectionLast', base: "slotRejectionQueued", vary: ["slot"], differs: "Other owners already rejected: lenaweber.eth created a rejection of the transfer and tomas-ruiz.eth approved it (2 of 3). You are the third and last. You create nothing.", title: "Others already created the rejection tx and you are the last of three — AWAITING_CONFIRMATIONS", focus: 'a', summary: "A rejection of the transfer already exists: lenaweber.eth created it and tomas-ruiz.eth approved it, so it has 2 of the 3 approvals it needs. You are the last of three and you create nothing: rejecting here means adding your approval to their rejection. The transfer has 1 of 3 (kofi-mensah.eth). A rejection only cancels the transfer once it is executed, and the Safe would accept your approval and the execution in one transaction, because the owner who sends the execution counts as approving. Compare #57, where no rejection exists and you create it alone.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] }), T({ id: 'r', kind: 'rejection', confs: [sig('lena'), sig('tomas')], proposer: 'lena', queuedDays: 1 })] }) },
  { id: 'slotRejectionLastRow', base: "slotRejectionReady", vary: ["confirmations","wallet"], differs: "The same situation as #56, opened on the rejection's own row instead of the transfer's: the rejection has 2 of 3 approvals (lenaweber.eth, tomas-ruiz.eth) and yours is the last.", title: "The same as #56, from the rejection's own row — AWAITING_CONFIRMATIONS", focus: 'r', summary: "The same situation as #56, seen from the other row. lenaweber.eth's rejection has 2 of 3 approvals (lenaweber.eth, tomas-ruiz.eth) and yours is the last one it needs. The frame opens on the rejection's row, which offers Approve transaction, as for any transaction. The list opens one row at a time, so the transfer's row above is collapsed; its Reject transaction button is the other way to the same wallet transaction.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] }), T({ id: 'r', kind: 'rejection', confs: [sig('lena'), sig('tomas')], proposer: 'lena', queuedDays: 1 })] }) },
  { id: 'batch', base: "acSign", vary: [], differs: "The transaction has three actions instead of one.", title: "Three actions in one transaction — AWAITING_CONFIRMATIONS", focus: 'a', summary: "The same transaction as #9, but it is a batch: three USDC transfers that run together or not at all. Approving it approves all three.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'simFail', base: "aeReady", vary: [], alert: 'simFail', differs: "The last simulation of the transaction failed, so executing it is likely to fail.", title: "Its simulation is likely to fail — AWAITING_EXECUTION", focus: 'a', summary: "The same transaction as #33: approved by 3 of 3 and next in line. Its last simulation failed, so executing it now would probably spend gas and fail (as in #42). Nothing about the approvals or the queue differs; only the simulation's result does.",
    build: () => W({ txs: [T({ confs: [sig('kofi'), sig('nadia'), sig('lena')] })] }) },
  { id: 'rejectThreshold1', base: "aeReady", vary: ["confirmations","safe","wallet"], differs: "Nobody has rejected, and this Safe needs only 1 approval. So you create the rejection yourself and your signature alone completes it. kofi-mensah.eth's transfer is ready to execute (1 of 1).", title: "Nobody created the rejection tx yet and yours is the only approval needed — AWAITING_EXECUTION", focus: 'a', summary: "No rejection exists yet. This Safe needs only 1 approval of its 5 owners, so you need nobody else: rejecting here means creating the rejection, and your signature alone completes it. kofi-mensah.eth proposed and approved the transfer, so it is ready to execute (1 of 1) and stays so until a rejection of it is executed. The Safe would accept creating and executing the rejection in one transaction. Compare #56, where the rejection already exists and you are its last approval.",
    build: () => W({ threshold: 1, txs: [T({ confs: [sig('kofi')] })] }) },
  // ---- what the dialogs show when something goes wrong: each frame starts from a life cycle frame and opens on the dialog's result
  // (dialog: which dialog opens; outcome: what the wallet, the service or the chain do; run: the primary action runs once it has loaded;
  // afterOpen: a change to the world after the dialog loaded; alert: a review warning; connectAs: the wallet a viewer without one connects)
  { id: 'apWalletReject', base: 'acSign', vary: [], dialog: 'approve', outcome: 'walletReject', run: true, differs: "You clicked Approve and declined the signature in your wallet.", title: "You declined the approval in your wallet — AWAITING_CONFIRMATIONS", focus: 'a', summary: "You opened Approve transaction and clicked Approve, then declined the signature request in your wallet. Nothing was sent: the transfer still has kofi-mensah.eth's approval only (1 of 3). The dialog stays open on the review with \"The approval was rejected in your wallet. Nothing was submitted.\" in red; Approve works again.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'apNetworkReject', base: 'acSign', vary: [], dialog: 'approve', outcome: 'networkReject', run: true, differs: "Your wallet was on another network, and you declined the switch to the Safe's network.", title: "You declined the switch to the Safe's network — AWAITING_CONFIRMATIONS", focus: 'a', summary: "Your wallet was on another network. When you clicked Approve, the app asked your wallet to switch to the Safe's network (Ethereum) and you declined. Nothing was signed. The dialog stays on the review with \"The network switch was rejected. Switch to the Safe's network to continue.\"; Approve asks again. Execute, Sign and create and Sign rejection end the same way when the switch is declined.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'apUncertain', base: 'acSign', vary: [], dialog: 'approve', outcome: 'uncertain', run: true, differs: "You signed the approval, but the answer of the Safe queue was lost on the way back.", title: "Your approval was sent but no answer came back — AWAITING_CONFIRMATIONS", focus: 'a', summary: "You signed the approval and the app sent it to the Safe queue, but the answer never came back (a timeout or a dropped connection). The app cannot tell whether the queue stored it, so the dialog says \"The result is not confirmed yet. Re-check before trying again.\" with a Re-check button. Re-check reads the queue: here it finds your approval and shows success. If the approval did not land, Re-check shows the same message again, and nothing tells you to approve again.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'apFailed', base: 'acSign', vary: [], dialog: 'approve', outcome: 'failed', run: true, differs: "You signed the approval, and the Safe queue refused it.", title: "The Safe queue refused your approval — AWAITING_CONFIRMATIONS", focus: 'a', summary: "You signed the approval, and the Safe queue answered with a refusal. The app shows the queue's own error as it comes; when the queue sends no message, that is the raw \"Safe request failed (status=500, url=…)\" drawn here. Your approval was not stored: the transfer keeps 1 of 3. The only button is Close.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'apContractOwner', base: 'acSign', vary: [], dialog: 'approve', outcome: 'unsupportedContractOwner', run: true, differs: "Your owner wallet is a smart contract wallet, and this Safe's version cannot check its signatures.", title: "Your owner wallet is a smart contract, and this Safe's version doesn't accept its signatures — AWAITING_CONFIRMATION", focus: 'a', summary: "You are an owner through a smart contract wallet (another Safe, for example). This Safe's version cannot verify a contract's signature, so the app stops before signing: \"This Safe version cannot verify signatures from a smart contract wallet. Connect an owner wallet that is not a contract.\" and Close. Three other checks end on the same red line with their own text: the wallet provider is unavailable, the Safe returned an invalid threshold, or no owner wallet on the Safe's network is connected.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'apConnectNonOwner', base: 'acDisconnected', vary: [], dialog: 'approve', outcome: 'ok', run: true, connectAs: 'nonOwner', differs: "With no wallet connected you clicked Approve and connected dmitri.eth, who is not an owner.", title: "You connected a wallet that is not an owner — AWAITING_CONFIRMATIONS", focus: 'a', summary: "No wallet was connected, so the card offered Approve transaction. You clicked it, the dialog asked for a wallet, and you connected dmitri.eth, who is not an owner of this Safe. The dialog opened again and, on Approve, ends in \"The connected wallet is not a current Safe owner.\" with only Close. Nothing earlier told you that only owners can approve.",
    build: () => W({ you: { who: 'nadia', connected: false }, txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'exWalletReject', base: 'aeReady', vary: [], dialog: 'execute', outcome: 'walletReject', run: true, differs: "You clicked Execute and declined the transaction in your wallet.", title: "You declined the execution in your wallet — AWAITING_EXECUTION", focus: 'a', summary: "You opened Execute Safe transaction and clicked Execute, then declined the transaction in your wallet. Nothing was sent and no gas was spent: the transfer is still ready to execute (3 of 3). The dialog stays on the review with \"The execution was rejected in your wallet. Nothing was sent.\"; Execute works again.",
    build: () => W({ txs: [T({ confs: [sig('kofi'), sig('nadia'), sig('lena')] })] }) },
  { id: 'exFailed', base: 'aeReady', vary: [], dialog: 'execute', outcome: 'failed', run: true, differs: "You clicked Execute, and your wallet or its node refused to send the transaction.", title: "Your wallet refused to send the execution — AWAITING_EXECUTION", focus: 'a', summary: "You clicked Execute, and your wallet or the node behind it refused the transaction before sending it (an estimate that fails, too little ETH for gas, a node error). Nothing was sent. The app shows the wallet's own message as it comes; here the common \"Internal JSON-RPC error.\", which says nothing about the cause. The only button is Close; the transfer stays ready to execute.",
    build: () => W({ txs: [T({ confs: [sig('kofi'), sig('nadia'), sig('lena')] })] }) },
  { id: 'exInnerFailure', base: 'aeReady', vary: [], dialog: 'execute', outcome: 'innerFailure', run: true, differs: "You executed it and it was mined, but the transfer inside failed; number 12 is used up.", title: "Your execution went through, but the transfer failed — FAILED", focus: 'a', summary: "You clicked Execute, the transaction was mined, and the Safe ran it, but the transfer inside failed (here: the Safe held too little USDC). The Safe still used up number 12 and paid the gas, so the transfer can never run again (FAILED). The dialog says \"The Safe transaction could not be executed.\" with Close, the same words as when the transaction reverts and nothing is used up (then it can be executed again). Behind the dialog the list already shows the result of the frame \"Executed, but the transfer failed\".",
    build: () => W({ txs: [T({ confs: [sig('kofi'), sig('nadia'), sig('lena')] })] }) },
  { id: 'exNotReady', base: 'aeReady', vary: [], dialog: 'execute', outcome: 'ok', run: true, afterOpen: (w) => { w.threshold = 4; w.log = w.log.concat(['while the dialog was open, the Safe raised its requirement from 3 to 4: event threshold_raised (E13) → AWAITING_CONFIRMATIONS']); }, differs: "While the Execute dialog was open, the Safe raised its requirement from 3 to 4 approvals.", title: "The Safe raised its requirement before you clicked Execute — AWAITING_CONFIRMATIONS", focus: 'a', summary: "You opened Execute Safe transaction with 3 of 3 approvals. Before you clicked Execute, another Safe transaction raised the requirement to 4, so the transfer needs one more approval (3 of 4). The app reads the Safe again on Execute and stops before sending: \"This Safe transaction is no longer ready to execute.\" with Close. It does not say why, although the plugin has a text for it: \"The Safe's owners or threshold changed after these confirmations were collected…\". The same happens when an owner who approved is removed.",
    build: () => W({ txs: [T({ confs: [sig('kofi'), sig('nadia'), sig('lena')] })] }) },
  { id: 'crWalletReject', base: 'draft', vary: [], dialog: 'create', outcome: 'walletReject', run: true, differs: "You clicked Sign and create and declined the signature in your wallet.", title: "You declined the signature in your wallet — DRAFT", focus: 'a', summary: "You built the transfer, opened Create Safe transaction and clicked Sign and create, then declined the signature in your wallet. Nothing was sent: the transfer is still only in your browser. The dialog stays open with \"The signature was rejected in your wallet. Nothing was submitted.\"; Sign and create works again. Sign rejection ends the same way.",
    build: () => W({ txs: [T({ inService: false, proposer: 'nadia' })] }) },
  { id: 'crQueueChanged', base: 'draft', vary: [], dialog: 'create', outcome: 'queueChanged', run: true, differs: "While the dialog was open, another owner queued a transaction on number 12, the number yours was built on; yours moves to number 13.", title: "Another transaction took its number while you reviewed it — DRAFT", focus: 'a', summary: "The dialog built your transfer on number 12 when it opened. While it was open, another owner queued a transaction on number 12. On Sign and create the app reads the queue again, re-prepares yours on number 13 and stops instead of opening your wallet: \"Another transaction was queued on the Safe since you reviewed this one, so it was rebuilt on the next free nonce. Review it again before signing.\" It stops because a new number gives a new hash, and the review's checks and the hashes you compare with your wallet belong to the old one. Nothing was signed; a second click on Sign and create signs the re-prepared transaction.",
    build: () => W({ txs: [T({ inService: false, proposer: 'nadia' })] }) },
  { id: 'crUncertain', base: 'draft', vary: [], dialog: 'create', outcome: 'uncertain', run: true, differs: "You signed and sent the transfer, but the answer of the Safe queue was lost on the way back.", title: "Your transaction was sent but no answer came back — DRAFT", focus: 'a', summary: "You signed the transfer and the app sent it to the Safe queue, but the answer never came back. The app cannot tell whether the queue stored it, so the dialog says \"The result is not confirmed yet. Re-check before trying again.\" with Re-check. Re-check here finds it in the queue and shows success. Until then, the model counts it as a draft that may or may not be queued.",
    build: () => W({ txs: [T({ inService: false, proposer: 'nadia' })] }) },
  { id: 'crFailed', base: 'draft', vary: [], dialog: 'create', outcome: 'failed', run: true, differs: "You signed the transfer, and the Safe queue refused it.", title: "The Safe queue refused your transaction — DRAFT", focus: 'a', summary: "You signed the transfer, and the Safe queue refused it. The app shows the queue's own error as it comes; with no message, the raw \"Safe request failed (status=500, url=…)\" drawn here. The transfer was not queued and exists only in your browser; Close returns to the Create transaction page with it still filled in.",
    build: () => W({ txs: [T({ inService: false, proposer: 'nadia' })] }) },
  { id: 'crLoadFailed', base: 'draft', vary: [], dialog: 'create', outcome: 'loadFailed', run: false, differs: "The app could not read the Safe from the chain to build the transaction.", title: "The Safe could not be read from the chain — DRAFT", focus: 'a', summary: "You clicked Create transaction, and the app could not read the Safe on its network to build the transaction. The dialog opens straight on \"The Safe's network can't be reached right now. Try again later.\" with Close, before anything can be signed. Your transfer stays filled in on the Create transaction page.",
    build: () => W({ txs: [T({ inService: false, proposer: 'nadia' })] }) },
  { id: 'waHashMismatch', base: 'acSign', vary: [], dialog: 'approve', alert: 'hashMismatch', differs: "The transaction's fields, as the Safe queue describes them, do not hash to the hash it is stored under.", title: "The details from the queue or our backend do not match its hash — AWAITING_CONFIRMATIONS", focus: 'a', summary: "The Safe queue describes a transaction whose fields do not produce the hash it is stored under, so what you would sign is not what you are shown. The review shows in red \"This transaction's fields do not match the hash it is stored under, so it cannot be signed.\" and Approve is disabled. The transfer has kofi-mensah.eth's approval (1 of 3), as in the frame it starts from.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'waVersionMismatch', base: 'acSign', vary: [], dialog: 'approve', alert: 'versionMismatch', differs: "The Safe reports version 1.4.1 on chain; the Safe queue says 1.3.0.", title: "The Safe and the Safe queue disagree on its version — AWAITING_CONFIRMATIONS", focus: 'a', summary: "The Safe reports one version on chain and the Safe queue another, so the app cannot be sure which Safe it is signing for. The review says so in red and Approve is disabled. The transfer has kofi-mensah.eth's approval (1 of 3), as in the frame it starts from.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'waDecoderDisagreement', base: 'acSign', vary: [], dialog: 'approve', alert: 'decoderDisagreement', differs: "The app's own reading of the calls and the remote decoder's disagree.", title: "Two readings of what it does disagree — AWAITING_CONFIRMATIONS", focus: 'a', summary: "The app reads the transaction's calls itself and also asks a remote decoder; here the two disagree about what it does. Either one may be wrong, so the review says so in red and Approve is disabled. The transfer has kofi-mensah.eth's approval (1 of 3), as in the frame it starts from.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'waHashUnverifiable', base: 'acSign', vary: [], dialog: 'approve', alert: 'hashUnverifiable', differs: "This Safe's version cannot recompute the hash, so the fields cannot be checked against it.", title: "Its hash cannot be checked — AWAITING_CONFIRMATIONS", focus: 'a', summary: "This Safe's version gives the app no way to recompute the transaction's hash, so it cannot check the fields against it. The review warns in orange and shows the hash the Safe queue reported; Approve stays enabled. The transfer has kofi-mensah.eth's approval (1 of 3), as in the frame it starts from.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'waIncompleteBatch', base: 'acSign', vary: [], dialog: 'approve', alert: 'incompleteBatch', differs: "Part of the batched calls could not be read, so the list of calls is incomplete.", title: "Part of it could not be read — AWAITING_CONFIRMATIONS", focus: 'a', summary: "The transaction batches several calls and the app could not read all of them, so the calls listed are not the whole transaction. The review says so in red, points to the Safe app, and Approve is disabled. The transfer has kofi-mensah.eth's approval (1 of 3), as in the frame it starts from.",
    // PROPOSED: a second, ordinary transaction, so the row with the incomplete action can be compared with one without, in a list
    build: () => W({ txs: [T({ confs: [sig('kofi')] }), ...(typeof PROPOSED !== 'undefined' && PROPOSED ? [T({ id: 'b', nonce: 13, confs: [sig('kofi')], queuedDays: 0 })] : [])] }) },
  { id: 'waDelegateTargetUnresolved', base: 'acSign', vary: [], dialog: 'approve', alert: 'delegateTargetUnresolved', differs: "The code at the delegate call's target could not be read.", title: "It delegate-calls an address whose code could not be read — AWAITING_CONFIRMATIONS", focus: 'a', summary: "The transaction delegate-calls another address, and the app could not read the code there, so it cannot tell whether the calls listed would run. The review warns in orange, asks you to refresh, and Approve is disabled until the read succeeds. The transfer has kofi-mensah.eth's approval (1 of 3), as in the frame it starts from.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'waCodelessDelegateCall', base: 'acSign', vary: [], dialog: 'approve', alert: 'codelessDelegateCall', differs: "The delegate call's target holds no code.", title: "It delegate-calls an address with no code — AWAITING_CONFIRMATIONS", focus: 'a', summary: "The transaction delegate-calls an address that holds no code: it would use up number 12, report success and run none of the calls listed. The review says in red not to sign or execute it, and Approve is disabled. The transfer has kofi-mensah.eth's approval (1 of 3), as in the frame it starts from.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'waUnrecognisedDelegateCall', base: 'acSign', vary: [], dialog: 'approve', alert: 'unrecognisedDelegateCall', differs: "The delegate call's target is not a known Safe batching contract.", title: "It delegate-calls a contract other than Safe's batching contracts — AWAITING_CONFIRMATIONS", focus: 'a', summary: "The transaction delegate-calls a contract that is not a known Safe batching contract. A delegate call runs with the Safe's own powers and could change its owners, threshold or code. The review warns in orange; Approve stays enabled. The transfer has kofi-mensah.eth's approval (1 of 3), as in the frame it starts from.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] })] }) },
  { id: 'waGasRefund', base: 'acSign', vary: [], dialog: 'approve', alert: 'gasRefund', differs: "The transaction has a gas price above zero, so executing it pays a refund from the Safe.", title: "It pays a gas refund out of the Safe — AWAITING_CONFIRMATIONS", focus: 'a', summary: "The transaction sets a gas price, so whoever executes it is refunded from the Safe's funds. The review warns in orange and asks you to check the gas price, gas token and refund receiver in the details; Approve stays enabled. The transfer has kofi-mensah.eth's approval (1 of 3), as in the frame it starts from.",
    build: () => W({ txs: [T({ confs: [sig('kofi')] })] }) },
];
const SIT = {};
SITUATIONS.forEach((s) => { SIT[s.id] = s; });

// ---------------------------------------------------------------- derivations
const isOwner = (w, who) => w.owners.includes(who);
const svcSigners = (w, t) => uniq(t.confs.map((c) => c.who).concat(t.onchain)).filter((o) => isOwner(w, o));
const chainSigners = (w, t) => uniq(t.confs.filter((c) => c.valid !== false).map((c) => c.who).concat(t.onchain)).filter((o) => isOwner(w, o));
const modelState = (w, t) => {
  if (t.exec) return t.exec.ok ? 'SUCCESS' : 'FAILED';
  if (t.nonce < w.nonce) return 'CANCELLED';
  if (t.pending) return 'EXECUTION_PENDING';
  if (t.inService) return svcSigners(w, t).length >= w.threshold ? 'AWAITING_EXECUTION' : 'AWAITING_CONFIRMATIONS';
  if (t.removed) return 'REMOVED_FROM_SERVICE';
  if (t.onchain.some((o) => isOwner(w, o))) return 'HASH_APPROVED_ONCHAIN';
  return 'DRAFT';
};
// safeTransactionUtils.getApprovalReadiness
const readiness = (w, t) => {
  if (t.exec) return t.exec.ok ? 'EXECUTED_SUCCESS' : 'EXECUTED_FAILURE';
  if (t.nonce < w.nonce) return 'SUPERSEDED';
  if (svcSigners(w, t).length < w.threshold) return 'AWAITING_APPROVALS';
  if (t.nonce === w.nonce) return 'READY_TO_EXECUTE';
  return 'WAITING_FOR_NONCE';
};
// Aragon's backend (app-backend): every ExecutionSuccess / ExecutionFailure of a tracked Safe is written as an execution row, whether
// or not the Safe service held the transaction; a pending row is listed only while its stored state is live, and it turns superseded
// once another transaction executes on its nonce (modules/workspace/pendingTransactions.ts, modules/safe/safeTransactions.ts)
const listed = (t, w) => !!t.exec || (!(w && t.nonce < w.nonce) && (t.inService || t.stale));
const content = (t) => CONTENT[t.kind] || CONTENT.transfer;
// SANDBOX. What a transfer does, in words: from the amount and the recipient the app already reads (it shows them once the action is open)
const usdc = (v) => (Number(v) / 1e6).toLocaleString('en-US') + ' USDC';
const nameOf = (a) => NAME[Object.keys(ADDR).find((k) => ADDR[k].toLowerCase() === a.toLowerCase())] || a.slice(0, 6) + '…' + a.slice(-4);
const says = (amount, to) => usdc(amount) + ' to ' + nameOf(to);
const ident = (t) => 'NCS-' + t.nonce;
const hashes = (t) => { const seed = t.kind + ':' + t.nonce; return { messageHash: hx('m' + seed), safeTxHash: hx('s' + seed) }; };
const slotOf = (w, nonce) => {
  const members = w.txs.filter((x) => x.nonce === nonce && x.inService && !x.exec);
  if (nonce < w.nonce) return { state: 'CONSUMED', members };
  return { state: members.length === 0 ? 'EMPTY' : members.length === 1 ? 'SINGLE' : 'CONFLICT', members };
};
const nm = (who) => NAME[who] || who;
// The names the app's address book gives these addresses (ENS names; the Safe and Ops Safe, which the workspace has named), so the
// kit's AddressOutput shows a name where the app would, as AddressBookProvider does through AddressResolutionProvider.
let ENTRIES = null;
const addrEntries = () => {
  if (ENTRIES) return ENTRIES;
  const kit = window.GovUiKit;
  ENTRIES = new Map([[kit.addressEntryKey(SAFE, 0), [{ label: 'Northstar Council Safe', source: 'workspace' }]], ...Object.keys(ADDR).map((k) => [kit.addressEntryKey(ADDR[k], 0), [k === 'ops' ? { label: 'Ops Safe', source: 'workspace' } : { label: NAME[k], source: 'ens' }]])]);
  return ENTRIES;
};

// The dimensions of a Safe transaction's situation. A frame differs from the others of its row only in the ones its situation
// lists in `vary` (◆ in the panel); every other dimension keeps the row's baseline value, so nothing on screen changes without a
// change in the transaction's situation.
const DIMS = [
  ['state', 'Model state'],
  ['lives', 'Where it exists'],
  ['confirmations', 'Confirmations'],
  ['nonce', 'Nonce position'],
  ['slot', 'Slot of its nonce'],
  ['execution', 'Execution'],
  ['safe', 'Safe'],
  ['wallet', 'Your wallet'],
  ['page', 'Your page'],
];
const dimValues = (w, t) => {
  const sv = svcSigners(w, t);
  const ch = chainSigners(w, t);
  const slot = slotOf(w, t.nonce);
  const you = w.you;
  let lives;
  if (t.exec && !t.exec.viaService) lives = 'chain only: executed without the Safe service; Aragon\'s backend lists it from the Safe\'s execution event';
  else if (t.exec) lives = 'the service (executed) and the chain';
  else if (t.inService) lives = 'the service queue';
  else if (t.removed) lives = 'nowhere in the service (deleted); signature copies still valid';
  else if (t.onchain.length) lives = 'chain only: approveHash, no service row';
  else lives = 'your browser only';
  const tagOf = (o) => (t.onchain.includes(o) ? ' on chain' : '');
  let conf;
  if (t.exec) conf = sv.length + ' of ' + w.threshold + ' used by the execution' + (sv.length ? ' (' + sv.map((o) => nm(o) + tagOf(o)).join(', ') + ')' : '');
  else if (t.inService) conf = sv.length + ' of ' + w.threshold + ' held by the service' + (sv.length ? ' (' + sv.map((o) => nm(o) + tagOf(o)).join(', ') + ')' : '') + (ch.length !== sv.length ? '; ' + ch.length + ' still valid on chain' : '');
  else conf = ch.length + ' of ' + w.threshold + ' outside the service' + (ch.length ? ' (' + ch.map((o) => nm(o) + (t.onchain.includes(o) ? ' on chain' : ' off chain')).join(', ') + ')' : '');
  const nonce = t.nonce < w.nonce ? t.nonce + ': used (Safe nonce ' + w.nonce + ')' : t.nonce === w.nonce ? t.nonce + ': next (Safe nonce ' + w.nonce + ')' : t.nonce + ': waiting behind nonce ' + w.nonce;
  const kinds = slot.members.map((m) => (m.id === t.id ? 'this ' + (m.kind === 'rejection' ? 'rejection' : 'transaction') : (m.kind === 'rejection' ? 'a rejection' : m.kind === 'replacement' ? 'a replacement' : 'a transfer') + ' (' + svcSigners(w, m).length + ' of ' + w.threshold + ')'));
  const winner = w.txs.find((x) => x.exec && x.nonce === t.nonce);
  let slotText = slot.state + (kinds.length ? ': ' + kinds.join(' + ') : '') + (slot.state === 'CONSUMED' && winner ? ' by ' + (winner.id === t.id ? 'this transaction' : winner.kind === 'rejection' ? 'a rejection' : winner.kind === 'replacement' ? 'a replacement' : 'a transfer') : '');
  if (t.nonce > w.nonce) { const lower = slotOf(w, w.nonce); slotText += '; next slot (' + w.nonce + ') is ' + lower.state; }
  const execution = t.exec ? 'mined, ' + (t.exec.ok ? 'ExecutionSuccess' : 'ExecutionFailure') : t.pending ? 'sent from ' + (t.pending.by === you.who ? 'your' : nm(t.pending.by) + "'s") + ' client, not mined' : 'none';
  const wallet = !you.connected ? 'not connected' : isOwner(w, you.who) ? nm(you.who) + ', an owner, ' + (sv.includes(you.who) ? 'has confirmed' : 'has not confirmed') : nm(you.who) + ', not an owner';
  return {
    state: modelState(w, t), lives, confirmations: conf, nonce, slot: slotText, execution,
    safe: w.threshold + ' of ' + w.owners.length + ' (' + w.owners.map(nm).join(', ') + ')',
    wallet, page: t.stale ? 'stale: loaded before the last change' : 'up to date',
  };
};
const CODE_ALERTS = ['delegateTargetUnresolved', 'codelessDelegateCall', 'unrecognisedDelegateCall'];
class Component extends DCLogic {
  state = { sid: null, w: null, sel: null, signId: '', signMode: 'approve', signOpen: false, createOpen: false, createExec: false, createKind: 'draft', createNonce: 0, createId: '', wizard: false, createdOk: false, autoRun: false, gate: null, gateKind: 'approve' };
  componentDidMount() { this.reset(); }
  componentDidUpdate(prev) {
    if (prev.situation !== this.props.situation) this.reset();
    // #22: the warning icon in the incomplete action's header says why on hover. The kit's header has no tooltip of its own,
    // so the prototype sets the browser's; in the app this is a change to the kit's action header
    if (PROPOSED && this.sit().alert === 'incompleteBatch') setTimeout(() => document.querySelectorAll('.ws-unread [class*="icon-warning"]').forEach((el) => { if (!el.querySelector('title')) { const t = document.createElementNS('http://www.w3.org/2000/svg', 'title'); t.textContent = 'Action is incomplete'; el.appendChild(t); } }), 300);
    // #23, #24, #25: the action is an ordinary decoded one ("View as" and its parameters), and the kit marks only an action it
    // could not decode. So the prototype adds the mark itself, from kit parts drawn in .ws-flag-src: the warning icon (with the
    // browser's tooltip) and the yellow name in the header, and the alert above the decoded view. In the app this is a kit change
    if (PROPOSED && CODE_ALERTS.includes(this.sit().alert) && !this._flagObs) {
      const mark = () => document.querySelectorAll('.ws-unread').forEach((box) => {
        const src = document.querySelector('.ws-flag-src'); if (!src) return;
        const name = box.querySelector('p[class*="type-title-item"]');
        if (name && !box.querySelector('.ws-flag-icon')) {
          const icon = src.querySelector('svg'); if (icon) { const c = icon.cloneNode(true); c.classList.add('ws-flag-icon'); const t = document.createElementNS('http://www.w3.org/2000/svg', 'title'); t.textContent = 'Runs code from an external contract address'; c.appendChild(t); name.classList.remove('text-surface-primary'); name.classList.add('text-warning-primary'); name.after(c); }
        }
        const body = box.querySelector('div[class*="self-start"]');
        const alert = src.querySelector('.ws-flag-alert');
        if (body && alert && !body.querySelector('.ws-flag-alert')) { const c = alert.cloneNode(true); c.style.width = '100%'; body.prepend(c); }
      });
      this._flagObs = new MutationObserver(mark); this._flagObs.observe(document.body, { childList: true, subtree: true }); setTimeout(mark, 300);
    }
    if (this._flagObs && !(PROPOSED && CODE_ALERTS.includes(this.sit().alert))) { this._flagObs.disconnect(); this._flagObs = null; }
  }
  sit() { return SIT[this.props.situation] || SIT.acSign; }
  reset = () => {
    // late actions: the app's own rule (getActionsRefetchInterval), every 2 s, 10 times, then the existing error
    clearTimeout(this._late); if (PROPOSED) this._late = setTimeout(() => this.setState({ lateFail: true }), 20000);
    const s = this.sit();
    const w = s.build();
    // a draft exists in the app only as the filled-in Create Safe transaction dialog, so its frames open on it
    const t = s.openCreate || s.dialog === 'create' ? this.tx(w, s.focus) : null;
    const st = s.openSign || s.dialog === 'approve' || s.dialog === 'execute' ? this.tx(w, s.focus) : null;
    const signMode = st ? (s.dialog === 'execute' || readiness(w, st) === 'READY_TO_EXECUTE' ? 'execute' : 'approve') : null;
    // a change that happens after the dialog has loaded (the dialog keeps what it read when it opened)
    if (s.afterOpen) s.afterOpen(w);
    // PROPOSED (#32): with no wallet connected, the frame opens on what the button does first: connect, then the eligibility check
    const gated = PROPOSED && !!st && !w.you.connected;
    // PROPOSED: these warnings left the dialog, so their frames open on the row, where what differs is
    const onRow = PROPOSED && ['versionMismatch', 'decoderDisagreement', 'hashUnverifiable', 'incompleteBatch', 'delegateTargetUnresolved', 'codelessDelegateCall', 'unrecognisedDelegateCall', 'gasRefund'].includes(s.alert);
    this.setState({ sid: s.id, w, sel: s.focus, signOpen: !!st && !gated && !onRow, createOpen: s.dialog === 'create', wizard: !!t, createdOk: false, autoRun: !!s.run, ...(t ? { createKind: 'draft', createNonce: t.nonce, createId: t.id } : {}),
      ...(st ? { signId: st.id, signMode } : {}), signAsReject: false, gate: null, lateFail: false }, gated ? () => this.guard(signMode, st.id, () => this.setState({ signOpen: true })) : undefined);
  };
  world() { return this.state.w && this.state.sid === this.sit().id ? this.state.w : this.sit().build(); }
  tx(w, id) { return w.txs.find((x) => x.id === id); }
  // applies a change to a copy of the world, with a log line
  change(fn, line) {
    const w = clone(this.world());
    const res = fn(w);
    if (line) w.log = w.log.concat([line]);
    this.setState({ w, sid: this.sit().id });
    return res;
  }
  // a transaction is mined (success or failure): the nonce is consumed; the world before is kept for a reorg (E27)
  mine(w, t, ok, by) {
    const before = clone(w);
    // E27 resumes the queue state the transaction was in before execute was sent, so no execution is pending there
    before.txs.forEach((x) => { if (x.nonce === t.nonce) { x.pending = null; x.appPending = null; } });
    w.history = w.history.concat([before]);
    t.exec = { ok, by, viaService: t.inService };
    t.pending = null;
    if (t.nonce === w.nonce) w.nonce += 1;
    w.txs.forEach((x) => { if (x.id !== t.id && x.nonce === t.nonce && x.pending) { x.pending = null; if (x.appPending === 'pending') x.appPending = 'reverted'; } });
  }

  // ---------------------------------------------------------- your clicks in the app
  // PROPOSED (#32), as usePermissionCheckGuard does for a vote: a button clicked with no wallet connects one, then the eligibility
  // check runs ("Checking permissions"); an owner goes on to the dialog, anyone else stops at "Not eligible to …". A connected
  // owner goes straight on (the check passes at once); a connected wallet that is not an owner has no buttons.
  guard = (kind, id, go) => {
    if (!PROPOSED || this.world().you.connected) return go();
    const who = this.sit().connectAs === 'nonOwner' ? 'dmitri' : 'nadia';
    this.change((w) => { w.you = { who, connected: true }; }, 'wallet connected: ' + nm(who));
    this.setState({ gate: 'loading', gateKind: kind, sel: id });
    setTimeout(() => {
      if (this.state.gate !== 'loading') return;
      if (isOwner(this.world(), who)) { this.setState({ gate: null }); go(); } else this.setState({ gate: 'denied', autoRun: false });
    }, 1200);
  };
  gateClose = () => this.setState({ gate: null });
  // PROPOSED (#2, #12): your own approval is the last one the transaction needs and it is the next one the Safe runs, so one wallet
  // transaction can approve (or create) and execute it. The button that would open the dialog opens a menu of the two choices instead.
  lastApproval(w, t) { return PROPOSED && !t.exec && t.nonce === w.nonce && svcSigners(w, t).filter((x) => x !== w.you.who).length === w.threshold - 1 && !svcSigners(w, t).includes(w.you.who); }
  canCreateExecute(w, nonce) { return PROPOSED && w.threshold === 1 && nonce === w.nonce && !w.txs.some((x) => x.inService && !x.exec); }
  openSignExecute = (id) => () => this.guard('approve', id, () => this.setState({ signId: id, signMode: 'approveExecute', signAsReject: false, signOpen: true, sel: id, autoRun: false }));
  openSign = (id) => () => {
    const w = this.world();
    const t = this.tx(w, id);
    const signMode = readiness(w, t) === 'READY_TO_EXECUTE' ? 'execute' : 'approve';
    this.guard(signMode, id, () => this.setState({ signId: id, signMode, signAsReject: false, signOpen: true, sel: id, autoRun: false }));
  };
  signClose = () => this.setState({ signOpen: false, autoRun: false });
  // proposed: the simulation is a secondary button on the approval card that opens the app's simulate dialog
  factsOpen = (t, refund) => { const f = this.state.facts || {}; return t.id in f ? f[t.id] : !!refund && t.id === this.sit().focus; };
  openSim = () => this.setState({ simOpen: true });
  simClose = () => this.setState({ simOpen: false });
  signDone = () => {
    const id = this.state.signId;
    this.setState({ signOpen: false, autoRun: false });
    const t = this.tx(this.world(), id);
    if (t && ['success', 'failure', 'reverted'].includes(t.appPending)) this.change((w) => { this.tx(w, id).appPending = null; });
  };
  signApplied = (kind) => {
    const id = this.state.signId;
    const you = this.world().you.who;
    if (kind === 'approve') this.change((w) => { const t = this.tx(w, id); if (!t.confs.some((c) => c.who === you)) t.confs.push(sig(you)); }, nm(you) + ' approves in the app: confirm_offchain');
    else if (kind === 'execute') this.change((w) => this.mine(w, this.tx(w, id), true, you), nm(you) + ' executes in the app: execute → EXECUTION_PENDING → mined_success → SUCCESS');
    else if (kind === 'executeFailure') this.change((w) => this.mine(w, this.tx(w, id), false, you), nm(you) + ' executes in the app: execute → EXECUTION_PENDING → mined_failure → FAILED');
    else if (kind === 'submitted') this.change((w) => { const t = this.tx(w, id); t.pending = { by: you }; t.appPending = 'pending'; }, nm(you) + ' executes in the app: execute → EXECUTION_PENDING (receipt not read)');
  };
  openReject = (id) => () => this.guard('reject', id, () => this.doReject(id));
  // PROPOSED: your signature is the last one the rejection needs (one is queued one approval short, or the Safe needs one approval)
  // and its number is the next the Safe runs, so one wallet transaction can sign and execute it: Reject opens a menu of the two choices
  canRejectExecute(w, t) {
    if (!PROPOSED || t.nonce !== w.nonce) return false;
    const rej = w.txs.find((x) => x.kind === 'rejection' && x.nonce === t.nonce && x.inService && !x.exec);
    return rej ? svcSigners(w, rej).length === w.threshold - 1 && !svcSigners(w, rej).includes(w.you.who) : w.threshold === 1;
  }
  openRejectExecute = (id) => () => this.guard('reject', id, () => this.doReject(id, true));
  doReject = (id, exec) => {
    const t = this.tx(this.world(), id);
    // PROPOSED (#44): a rejection of a number is one transaction whoever creates it, so when one is already queued, Reject adds
    // your approval to it; the app today proposes it a second time
    const queued = PROPOSED ? this.world().txs.find((x) => x.kind === 'rejection' && x.nonce === t.nonce && x.inService && !x.exec) : null;
    if (queued) { this.setState({ signId: queued.id, signMode: exec ? 'approveExecute' : 'approve', signAsReject: true, signOpen: true, sel: id, autoRun: false }); return; }
    this.setState({ wizard: false, createdOk: false, createOpen: true, createExec: !!exec, createKind: 'reject', createNonce: t.nonce, createId: id, sel: id });
  };
  openCreate = () => this.guard('create', this.sit().focus, () => this.doCreate());
  doCreate = () => {
    const w = this.world();
    const t = this.tx(w, this.sit().focus);
    const fst = modelState(w, t);
    if (!t.stale && ['DRAFT', 'HASH_APPROVED_ONCHAIN', 'REMOVED_FROM_SERVICE'].includes(fst)) {
      // with a choice to make (create, or create and execute) the wizard shows first; otherwise the dialog opens over it, as before
      this.setState({ wizard: true, createdOk: false, createOpen: !this.canCreateExecute(w, t.nonce), createExec: false, createKind: 'draft', createNonce: t.nonce, createId: t.id, sel: t.id });
      return;
    }
    // nothing of this frame to propose: the app builds an unrelated transaction on the service's next nonce
    const queued = w.txs.filter((x) => x.inService && !x.exec).map((x) => x.nonce);
    const next = Math.max(w.nonce, ...queued.map((n) => n + 1));
    this.setState({ wizard: true, createdOk: false, createOpen: !this.canCreateExecute(w, next), createExec: false, createKind: 'new', createNonce: next, createId: '', sel: t.id });
  };
  createClose = () => this.setState({ createOpen: false, autoRun: false });
  // Done after the transaction was created: the app leaves New transaction for the Transactions list; after an error it stays
  createDone = () => this.setState(this.state.createdOk ? { createOpen: false, wizard: false, autoRun: false } : { createOpen: false, autoRun: false });
  // New transaction page (the create dialog opens over it, as in the app): its last step reopens the dialog, the X leaves it
  wizardNext = () => this.setState({ createOpen: true, createExec: false });
  wizardNextExecute = () => this.setState({ createOpen: true, createExec: true });
  wizardExit = (e) => {
    if (!e || !e.target || !e.target.closest || !e.target.closest('.wizard-nav__close')) return;
    e.preventDefault();
    this.setState({ wizard: false, createOpen: false });
  };
  // The wizard is shown filled in and is not editable here: the callbacks of ActionsEditor (actions.js) do nothing.
  wizardCallbacks = { pick() {}, importActions() {}, patch() {}, touch() {}, openAsset() {}, openOwner() {}, recipient() {}, accept() {}, remove() {}, move() {} };
  // One Transfer, as AppActions' controller hands it to ActionsEditor (its errors, the Safe's owners, its encoding).
  wizardView(amount, name, address) {
    const actions = [{ id: 'lc1', kind: 'transfer', asset: TOKEN_USDC, amount, recipient: name, accepted: address, ens: name }];
    return window.AppActions.controller({ state: { ...window.AppActions.initialState(), actions }, setState() {} }, 'safe').view();
  }
  created = (info) => {
    const you = this.world().you.who;
    const { createKind, createNonce, createId } = this.state;
    if (createKind !== 'reject') this.setState({ createdOk: true });
    if (createKind === 'reject' && info && info.execute) {
      // one transaction from your wallet: the rejection runs with you, the sender, as its one approval, and uses up the number
      this.change((w) => { const r = T({ id: 'r' + createNonce + (w.txs.length), kind: 'rejection', nonce: createNonce, confs: [sig(you)], proposer: you, queuedDays: 0 }); w.txs.push(r); this.mine(w, r, true, you); },
        nm(you) + ' rejects and executes in the app: one transaction, the rejection of nonce ' + createNonce + ' executed with the sender as its approval');
      return;
    }
    if (createKind === 'reject') {
      this.change((w) => { w.txs.push(T({ id: 'r' + createNonce + (w.txs.length), kind: 'rejection', nonce: createNonce, confs: [sig(you)], proposer: you, queuedDays: 0 })); },
        nm(you) + ' rejects in the app: propose_signed of the rejection of nonce ' + createNonce + ' (slot S1/S2)');
      return;
    }
    const shift = (info && info.nonceShift) || 0;
    if (info && info.execute) {
      // one transaction from your wallet: the Safe runs it with you, the sender, as its one approval; it never waits in the queue
      this.change((w) => {
        let t = createKind === 'new' ? null : this.tx(w, createId);
        if (!t) { t = T({ id: 'n' + w.txs.length, kind: 'other', nonce: createNonce, confs: [], proposer: you, queuedDays: 0 }); w.txs.push(t); }
        t.inService = true; t.removed = false; t.stale = false; t.confs = [sig(you)]; t.proposer = you; t.proposedBy = null; t.queuedDays = 0;
        this.mine(w, t, true, you);
      }, nm(you) + ' creates and executes in the app: one transaction, execute with the sender as the approval → SUCCESS');
      return;
    }
    if (createKind === 'new') {
      this.change((w) => { w.txs.push(T({ id: 'n' + w.txs.length, kind: 'other', nonce: createNonce + shift, confs: [sig(you)], proposer: you, queuedDays: 0 })); },
        nm(you) + ' creates another transaction in the app: propose_signed on nonce ' + (createNonce + shift) + ' (a different slot)');
      return;
    }
    this.change((w) => {
      const t = this.tx(w, createId);
      if (shift) w.txs.push(T({ id: 'q', kind: 'queued', nonce: t.nonce, confs: [sig('kofi')], proposer: 'kofi', queuedDays: 0 }));
      t.nonce += shift; t.inService = true; t.removed = false; t.stale = false; t.confs = [sig(you)]; t.proposer = you; t.proposedBy = null; t.queuedDays = 0;
    }, nm(you) + ' creates in the app: propose_signed' + (shift ? ' (rebuilt on nonce +' + shift + ' after the queue changed)' : ''));
  };
  connect = () => {
    const who = this.sit().connectAs === 'nonOwner' ? 'dmitri' : 'nadia';
    this.change((w) => { w.you = { who, connected: true }; }, 'wallet connected: ' + nm(who));
    // the wallet modal closes the dialog and the app opens it again, which reads the transaction anew
    if (this.state.signOpen) { this.setState({ signOpen: false }); setTimeout(() => this.setState({ signOpen: true }), 450); }
    if (this.state.createOpen) { this.setState({ createOpen: false }); setTimeout(() => this.setState({ createOpen: true }), 450); }
  };

  // ---------------------------------------------------------- the panel: effects of the yaml triggers when someone else acts
  effect(trigger, w, t) {
    const you = w.you.who;
    const others = w.owners.filter((o) => o !== you).concat(isOwner(w, you) ? [you] : []);
    if (trigger === 'propose_signed') {
      const a = others[0];
      t.inService = true; t.removed = false; t.stale = false; t.confs = [sig(a)]; t.proposer = a; t.proposedBy = null;
      return { actor: nm(a), how: 'proposes it with their signature' };
    }
    if (trigger === 'propose_nested') {
      t.inService = true; t.removed = false; t.confs = []; t.proposer = 'owner Safe'; t.proposedBy = 'nested owner';
      return { actor: 'a nested owner', how: 'proposes it through an owner Safe (no confirmation stored)' };
    }
    if (trigger === 'confirm_offchain') {
      const done = svcSigners(w, t);
      const a = others.find((o) => !done.includes(o));
      if (!a) return { error: 'Every owner has confirmed; a repeat is refused (HTTP 409).' };
      t.confs.push(sig(a));
      return { actor: nm(a), how: 'confirms off chain' };
    }
    if (trigger === 'approve_hash') {
      const done = uniq(t.onchain.concat(t.inService ? svcSigners(w, t) : []));
      const a = others.find((o) => !done.includes(o));
      if (!a) return { error: 'Every owner has already confirmed or approved.' };
      t.onchain.push(a);
      return { actor: nm(a), how: 'calls approveHash on chain' };
    }
    if (trigger === 'execute') {
      const st = modelState(w, t);
      let a = 'kofi';
      if (st === 'AWAITING_CONFIRMATIONS') {
        const done = chainSigners(w, t);
        a = others.find((o) => !done.includes(o));
        if (!a) return { error: 'No owner is left to complete the threshold.' };
      }
      t.pending = { by: a, implicit: st === 'AWAITING_CONFIRMATIONS' ? a : null };
      return { actor: nm(a), how: 'sends execTransaction from their own client' };
    }
    if (trigger === 'delete') {
      if (st0(w, t) === 'CANCELLED') { t.inService = false; return { actor: nm(t.proposer), how: 'deletes the row (it stays CANCELLED)' }; }
      t.inService = false; t.removed = true; t.stale = false;
      return { actor: nm(t.proposedBy || t.proposer), how: 'deletes it from the service' };
    }
    if (trigger === 'sibling_mined') {
      if (t.nonce !== w.nonce) return { error: 'Nonce ' + t.nonce + ' is not next (the Safe is at ' + w.nonce + '): a sibling can only be mined once the lower nonces are used.' };
      // only a rival that holds enough valid signatures can be executed (fewer revert with GS020); otherwise the winner comes from outside the service
      const rival = w.txs.find((x) => x.id !== t.id && x.nonce === t.nonce && !x.exec && x.inService && chainSigners(w, x).length >= w.threshold);
      if (rival) { this.mine(w, rival, true, 'lena'); return { actor: 'lenaweber.eth', how: 'executes ' + (rival.kind === 'rejection' ? 'the rejection' : 'the other transaction') + ' on nonce ' + t.nonce }; }
      const winner = T({ id: 'x' + t.nonce, kind: 'replacement', nonce: t.nonce, inService: false, confs: [sig('kofi'), sig('lena')], proposer: 'kofi' });
      w.txs.push(winner);
      this.mine(w, winner, true, 'kofi');
      return { actor: 'kofi-mensah.eth', how: 'executes another transaction on nonce ' + t.nonce + ' outside the service' };
    }
    if (trigger === 'owner_removed') {
      const signers = svcSigners(w, t).filter((o) => o !== you);
      const o = signers[signers.length - 1];
      if (!o) return { error: 'No confirming owner other than you to remove.' };
      w.owners = w.owners.filter((x) => x !== o);
      if (w.threshold > w.owners.length) w.threshold = w.owners.length;
      return { actor: 'another Safe transaction', how: 'removes ' + nm(o) + ' as an owner' };
    }
    if (trigger === 'threshold_raised') {
      if (w.threshold >= w.owners.length) return { error: 'The threshold already equals the number of owners.' };
      w.threshold += 1;
      return { actor: 'another Safe transaction', how: 'raises the threshold to ' + w.threshold };
    }
    if (trigger === 'threshold_lowered') {
      if (w.threshold <= 1) return { error: 'The threshold is already 1.' };
      w.threshold -= 1;
      return { actor: 'another Safe transaction', how: 'lowers the threshold to ' + w.threshold };
    }
    if (trigger === 'mined_success' || trigger === 'mined_failure') {
      const ok = trigger === 'mined_success';
      if (t.pending && !t.pending.implicit && chainSigners(w, t).length < w.threshold) return { error: 'Only ' + chainSigners(w, t).length + ' of ' + w.threshold + ' signatures validate on chain, so execTransaction reverts (GS026) and is never mined: use reverted.' };
      const by = t.pending ? t.pending.by : 'kofi';
      const mine = t.appPending === 'pending';
      this.mine(w, t, ok, by);
      if (mine) t.appPending = ok ? 'success' : 'failure';
      return { actor: 'the chain', how: ok ? 'mines it with ExecutionSuccess' : 'mines it with ExecutionFailure' };
    }
    if (trigger === 'reverted' || trigger === 'dropped') {
      t.pending = null;
      if (t.appPending === 'pending') t.appPending = trigger;
      return { actor: 'the chain', how: trigger === 'reverted' ? 'reverts the outer transaction' : 'drops it from the mempool' };
    }
    if (trigger === 'reorg') {
      if (w.history.length) return { actor: 'the chain', how: 'reorgs the block out', restore: true };
      // a frame that starts executed has no recorded history: undo the execution on the last used nonce
      const n = w.nonce - 1;
      w.txs.forEach((x) => { if (x.nonce === n && x.exec) x.exec = null; });
      w.txs = w.txs.filter((x) => !(x.id === 'x' + n));
      w.nonce = n;
      return { actor: 'the chain', how: 'reorgs the block with the execution on nonce ' + n + ' out' };
    }
    return { error: 'Not simulated.' };
  }
  // the yaml rows for the selected transaction, each evaluated in the current world
  transitionRows(w, t, app) {
    const st = modelState(w, t);
    const rows = TR.filter((r) => r.from === st);
    return rows.map((r) => {
      const name = TRIGGER_LABEL[r.trigger];
      const ref = r.refs && r.refs.length ? ' (' + r.refs.join(', ') + ')' : '';
      if (r.rejects) return { cls: 'lc-row lc-row--off', label: name + ' → refused' + ref, note: r.rejects + this.appHint(r.trigger, st, app), hasButton: false };
      const w2 = clone(w);
      const t2 = this.tx(w2, t.id);
      const pre = {
        signatures_held: chainSigners(w, t).length >= w.threshold,
        nonce_is_next: t.nonce === w.nonce,
        caller_completes_threshold: chainSigners(w, t).length === w.threshold - 1 && w.owners.some((o) => !chainSigners(w, t).includes(o)),
      };
      const eff = this.effect(r.trigger, w2, t2);
      const after = eff.error ? null : svcSigners(w2, t2).length;
      const post = { below_threshold: after != null && after < w2.threshold, threshold_met: after != null && after >= w2.threshold };
      const conds = (r.when || []).map((c) => c + (c in pre ? (pre[c] ? ' ✓' : ' ✗') : (eff.error ? '' : post[c] ? ' ✓' : ' ✗')));
      const ok = !eff.error && (r.when || []).every((c) => (c in pre ? pre[c] : post[c]));
      const to = r.to === '@resume' ? 'the queue state it was in' : r.to;
      const label = name + (conds.length ? ' [' + conds.join(', ') + ']' : '') + ' → ' + to + ref;
      const note = (eff.error ? eff.error : ok ? eff.actor + ' ' + eff.how + '.' : 'Condition not met here.') + (r.notes ? ' ' + r.notes + '.' : '') + this.appHint(r.trigger, st, app);
      return {
        cls: ok ? 'lc-row' : 'lc-row lc-row--off', label, note, hasButton: true, disabled: !ok, button: 'Apply',
        run: () => {
          if (!ok) return;
          if (eff.restore) { this.change((ww) => { const prev = ww.history[ww.history.length - 1]; Object.keys(ww).forEach((k) => delete ww[k]); Object.assign(ww, prev); }, 'event reorg (E27): the last execution is undone'); return; }
          this.change((ww) => { this.effect(r.trigger, ww, this.tx(ww, t.id)); }, name + ': ' + eff.actor + ' ' + eff.how + ' → ' + to);
        },
      };
    });
  }
  appHint(trigger, st, app) {
    if (trigger === 'confirm_offchain') return app.canApprove ? ' In the app: Approve transaction.' : '';
    if (trigger === 'execute') return app.canExecute && !app.executeDisabled ? ' In the app: Execute Safe transaction.' : '';
    if (trigger === 'propose_signed') return app.canCreate ? ' In the app: New transaction → Sign and create (rebuilds the same content on the same nonce).' : '';
    if (trigger === 'approve_hash') return ' The app never approves on chain.';
    if (trigger === 'delete') return ' The app has no delete.';
    if (trigger === 'propose_nested') return ' The app does not propose through an owner Safe.';
    return '';
  }

  // ---------------------------------------------------------- the app's row for a transaction (safeTransactionVoting + list item)
  appRow(w, t) {
    const kit = window.GovUiKit;
    const you = w.you;
    const owner = isOwner(w, you.who);
    const canAct = !you.connected || owner;
    const rd = readiness(w, t);
    const live = !t.exec && rd !== 'SUPERSEDED';
    const signers = svcSigners(w, t);
    const youConfirmed = you.connected && signers.includes(you.who);
    const rejection = t.kind === 'rejection';
    const rej = !rejection ? w.txs.find((x) => x.kind === 'rejection' && x.nonce === t.nonce && x.inService && !x.exec) : null;
    const rejSigners = rej ? svcSigners(w, rej) : [];
    const rejected = !!rej && you.connected && rejSigners.includes(you.who);
    const n = w.owners.length;
    const voteRows = {};
    for (let k = 0; k < 4; k += 1) { voteRows['a' + k] = k < signers.length; voteRows['v' + k] = signers[k] ? { address: ADDR[signers[k]], name: NAME[signers[k]] } : {}; }
    const c = content(t);
    const when = Date.now() - t.queuedDays * DAY;
    // an executed row is dated by its block, a pending one by its submission (workspaceTransactionUtils.getTimestamp)
    const execAt = Date.now() - 3600000;
    const action = rejection ? null : { type: 'Transfer', from: SAFE, to: c.to, data: c.data, value: '0', inputData: { function: 'transfer', contract: 'USD Coin', parameters: [{ name: 'to', type: 'address', value: c.recipient }, { name: 'value', type: 'uint256', value: c.amount }] } };
    const pendingRow = !t.exec;
    const batch = this.sit().id === 'batch' && t.id === this.sit().focus;
    const transferOf = (to, amount) => ({ type: 'Transfer', from: SAFE, to: c.to, data: c.data, value: '0', inputData: { function: 'transfer', contract: 'USD Coin', parameters: [{ name: 'to', type: 'address', value: to }, { name: 'value', type: 'uint256', value: amount }] } });
    const awaiting = rd === 'AWAITING_APPROVALS';
    const execState = rd === 'READY_TO_EXECUTE' || rd === 'WAITING_FOR_NONCE';
    // executed without the Safe service: the backend lists the execution from its event before it holds the Safe's record,
    // so the row has no nonce (workspaceTransactionListItem buildExecutionDisplay), no action count, and the actions read
    // answers 404 (safeExecutionDetails → transactionExecutionActions loadError)
    const unrecorded = !!t.exec && !t.exec.viaService;
    const flagged = PROPOSED && t.id === this.sit().focus && !rejection;
    const unread = flagged && this.sit().alert === 'incompleteBatch';
    // #23, #24, #25: one state. The action that runs code from an external contract address is marked the way #22's incomplete action is
    const code = flagged && CODE_ALERTS.includes(this.sit().alert);
    // #59: the last simulation failed. Today the simulation card says so; proposed, the Simulate button and the main button carry it
    const simFail = this.sit().alert === 'simFail' && t.id === this.sit().focus && !rejection;
    const count = batch ? 3 : unread ? 2 : 1;
    const refund = this.sit().alert === 'gasRefund'; const hs = hashes(t); const ZERO = '0x0000000000000000000000000000000000000000';
    const named = code; // #23, #24 and #25 are one state and show one screen
    const NONE = [];
const FLAG = unread ? ['This transaction has an incomplete action', 'Action is incomplete', 'Some of this action’s data is missing, so its effects may not be what you or whoever created it intend.']
      : ['Runs code from an external contract address', 'Runs code from an external contract address', 'This action runs another contract’s code as if it were the Safe’s own.'];
    // Proposed mock: the activity log that takes the Votes tab's place. Created, then each approval in order, then what it waits for.
    const who = (o) => window.React ? window.React.createElement('span', { className: 'ws-sv-log-who' }, window.React.createElement(kit.MemberAvatar, { address: ADDR[o], ensName: NAME[o], size: 'sm' }), window.React.createElement(kit.AddressOutput, { address: ADDR[o] })) : NAME[o];
    const at = (ms) => kit.formatterUtils.formatDate(ms, { format: kit.DateFormat.YEAR_MONTH_DAY_TIME });
    const missing = w.threshold - signers.length;
    // executed without the Safe service (#50): who created and approved it is not known, so the log is the execution alone
    const log = !PROPOSED ? [] : unrecorded ? [{ cls: 'ws-sv-log-row', text: 'Executed by', who: who(t.exec.by), date: at(execAt) }] : [
      { cls: 'ws-sv-log-row', text: t.proposedBy ? 'Proposed by' : 'Created by', who: who(t.proposedBy || t.proposer), date: at(when) },
      ...signers.map((o, k) => ({ o, ms: o === you.who && o !== t.proposer ? (t.exec ? execAt - 1800000 : Date.now() - 60000) : when + k * 2 * 3600000 })).sort((x, y) => x.ms - y.ms).map((x) => ({ cls: 'ws-sv-log-row', text: 'Approved by', who: who(x.o), date: at(x.ms) })),
      // an executed transaction keeps its card and log; the execution is the log's last line (the kit's "Executed by")
      ...(t.exec ? [{ cls: 'ws-sv-log-row', text: 'Executed by', who: who(t.exec.by), date: at(execAt) }] : []),
    ];
    return Object.assign({}, voteRows, {
      compact: PROPOSED, thresholdCount: w.threshold, ownerCount: n, log, simulate: PROPOSED && !rejection && !t.exec ? this.openSim : null,
      // proposed: the card, its log and "Transaction details" stay on an executed transaction. Executed without the Safe service (#50), the
      // approvals are not known, so the count is left out
      showCard: (pendingRow && rd !== 'SUPERSEDED') || (!!t.exec && !unrecorded), noStat: false,
      // SANDBOX. The action array is a level of its own: heading, list, footer, and what is said about the list as a whole
      actionTotal: unrecorded || rejection ? '' : String(count), extra1: batch, extra2: batch,
      action1: transferOf(ADDR.ines, '400000000'), action2: transferOf(ADDR.tomas, '1250000000'),
      // each level says what it is: the row's title is what the transaction does, a line of the list what that action does
      title: unrecorded ? 'Northstar Council Safe' : rejection ? 'Onchain rejection' : count > 1 ? count + ' actions' : code ? 'signMessage on SignMessageLib' : 'Transfer ' + says(c.amount, c.recipient),
      meta: (unrecorded ? '' : 'Northstar Council Safe, ') + at(t.exec ? execAt : when),
      // with one action the title already says it, so the line does not say it again
      say0: rejection || count < 2 ? '' : says(c.amount, c.recipient), say1: says('400000000', ADDR.ines), say2: says('1250000000', ADDR.tomas),
      simWarning: simFail, canSimulate: !rejection && !t.exec, footerCls: 'ws-sb-foot',
      // the row's own warning icon is a summary for the closed row: once open, the warning shows where it is, on the action
      openIcon: rejection ? 'CLOSE' : 'BLOCKCHAIN_SMARTCONTRACT', openIconVariant: rejection ? 'critical' : 'neutral',
      // the transaction's own facts: its history, always shown, and its fields behind a plain button
      factsOpen: this.factsOpen(t, refund), factsIcon: this.factsOpen(t, refund) ? 'CHEVRON_UP' : 'CHEVRON_DOWN', toggleFacts: () => this.setState({ facts: Object.assign({}, this.state.facts, { [t.id]: !this.factsOpen(t, refund) }) }),
      // proposed: the Settings tab's content is the collapsed "Transaction details" card under the approval card; #26 opens it
      detailsOpen: PROPOSED && refund && t.id === this.sit().focus ? ['details'] : [],
      id: t.id,
      icon: rejection ? 'CLOSE' : unread || code || (PROPOSED && simFail) ? 'WARNING' : 'BLOCKCHAIN_SMARTCONTRACT', iconVariant: rejection ? 'critical' : unread || code || (PROPOSED && simFail) ? 'warning' : 'neutral',
      identifier: ident(t), hasIdentifier: !unrecorded, summaryIdentifier: unrecorded ? '' : ident(t),
      description: (rejection ? 'Onchain rejection, ' : '') + kit.formatterUtils.formatDate(t.exec ? execAt : when, { format: kit.DateFormat.YEAR_MONTH_DAY_TIME }),
      // #42, #51 (proposed): an execution whose actions failed is tagged "Failed", the kit's own proposal status and colour; nothing else changes
      statusLabel: t.exec ? (typeof PROPOSED !== 'undefined' && PROPOSED && !t.exec.ok ? 'Failed' : 'Executed') : signers.length >= w.threshold ? 'Executable' : 'Active', statusVariant: t.exec ? (typeof PROPOSED !== 'undefined' && PROPOSED && !t.exec.ok ? 'critical' : 'success') : 'info',
      // the card reads the transaction from the queue and renders nothing once it is gone: executed, cancelled, or deleted and re-read
      pending: pendingRow && rd !== 'SUPERSEDED', executed: !!t.exec, isRejection: rejection, hasActions: !rejection && !unrecorded, actionsError: unrecorded && (!PROPOSED || !!this.state.lateFail), actionsLoading: unrecorded && PROPOSED && !this.state.lateFail, totalActions: unrecorded ? (PROPOSED && !this.state.lateFail && window.React ? window.React.createElement('span', { className: 'ws-loading-value' }, window.React.createElement(kit.Spinner, { size: 'md', variant: 'primary' }), 'Loading actions data') : null) : 1, hasSimulation: !rejection,
      progress: (signers.length / n) * 100, threshold: (w.threshold / n) * 100, showStatus: signers.length < w.threshold,
      progressDescription: { value: signers.length, text: 'of ' + n + ' members' },
      tab: t.id === this.sit().focus ? (typeof PROPOSED !== 'undefined' && PROPOSED && refund ? 'DETAILS' : this.sit().tab || 'BREAKDOWN') : 'BREAKDOWN',
      waiting: rd === 'WAITING_FOR_NONCE',
      waitingTitle: 'This transaction is queued behind nonce ' + w.nonce + '.',
      waitingText: 'It can be executed once the Safe reaches nonce ' + t.nonce + '.',
      superseded: rd === 'SUPERSEDED',
      rejQueued: !!rej && live,
      rejQueuedText: rej ? 'It has ' + rejSigners.length + ' of ' + w.threshold + ' approvals. Nonce ' + t.nonce + ' can be used once, so this transaction can no longer be executed after the rejection is.' : '',
      canApprove: awaiting && !youConfirmed && canAct, isApproved: awaiting && youConfirmed,
      canExecute: execState && canAct, executeDisabled: rd === 'WAITING_FOR_NONCE',
      canReject: canAct && !rejection && live && !rejected, rejected: canAct && !rejection && live && rejected,
      approve: this.openSign(t.id), execute: this.openSign(t.id), reject: this.openReject(t.id),
      // #12: Approve opens a menu of "Approve and execute" and "Approve only"; drawn open on the frame that is about it
      approveMenu: awaiting && !youConfirmed && canAct && this.lastApproval(w, t), approveExecute: this.openSignExecute(t.id), menuOpen: ['acLast', 'slotRejectionLastRow'].includes(this.sit().id) && t.id === this.sit().focus,
      // Reject as a menu of "Reject and execute" and "Reject only"; drawn open on the two frames that are about it
      rejectMenu: canAct && !rejection && live && !rejected && this.canRejectExecute(w, t), rejectExecute: this.openRejectExecute(t.id), rejectMenuOpen: ['slotRejectionLast', 'rejectThreshold1'].includes(this.sit().id) && t.id === this.sit().focus,
      voteCount: signers.length,
      settings: [
        // proposed: "Transaction details" holds only what is fixed with the transaction, so not the Safe's version, threshold or current nonce
        ...(typeof PROPOSED !== 'undefined' && PROPOSED ? [{ term: 'Safe address', definition: '0x515f…02e2', copyValue: SAFE, link: { href: 'https://etherscan.io/address/' + SAFE, isExternal: true, isOnchainEntity: true } }] : [
        { term: 'Safe address', definition: '0x515f…02e2', description: 'Safe 1.4.1', copyValue: SAFE, link: { href: 'https://etherscan.io/address/' + SAFE, isExternal: true, isOnchainEntity: true } },
        { term: 'Required confirmations', definition: w.threshold + ' of ' + n },
        { term: 'Current Safe nonce', definition: String(w.nonce) },
        ]),
        // Proposed, TEMPORARY: what "Verify transaction details" held in the removed review dialog, parked in the Settings tab so
        // nothing is lost (the hashes are the only way to compare with a hardware wallet). Not the right home: to be replaced
        ...(typeof PROPOSED !== 'undefined' && PROPOSED ? [
          ...(refund ? [{ term: 'Gas refund', definition: 'Pays up to 0.002 ETH for gas to whoever executes.' }] : []),
          { term: 'Nonce', definition: String(t.nonce) },
          { term: 'Safe tx gas', definition: '0' },
          { term: 'Base gas', definition: '0' },
          { term: 'Gas price', definition: refund ? '1000000000' : '0' },
          // addresses and hashes the way the app shows them everywhere: short, underlined, the full value and its copy button in the popover
          { term: 'Gas token', definition: window.React.createElement(kit.AddressOutput, { address: ZERO, mode: 'address' }) },
          { term: 'Refund receiver', definition: window.React.createElement(kit.AddressOutput, { address: ZERO, mode: 'address' }) },
          { term: 'Domain hash', definition: window.React.createElement(kit.HashOutput, { value: DOMAIN }) },
          { term: 'Message hash', definition: window.React.createElement(kit.HashOutput, { value: hs.messageHash }) },
          { term: 'Transaction hash', definition: window.React.createElement(kit.HashOutput, { value: hs.safeTxHash }) },
        ] : []),
      ].filter((x) => !(typeof PROPOSED !== 'undefined' && PROPOSED && unrecorded) || x.term === 'Safe address').concat(typeof PROPOSED !== 'undefined' && PROPOSED && t.exec ? [
        // the onchain transaction that executed it: the "Transaction" line of the kit's execution summary, which the log replaces
        { term: 'Transaction', definition: window.React.createElement(kit.HashOutput, { value: hx('exec' + t.id + t.nonce) }), link: { href: 'https://etherscan.io/tx/' + hx('exec' + t.id + t.nonce), isExternal: true } },
      ] : []),
      action, selector: rejection ? '0x' : c.data.slice(0, 10),
      // #22: the bytes of the bundle the app could not split into actions, shown as one more item the way an undecoded action is
      // (no inputData: "Unknown", the header's warning icon, the raw view). The case drawn: the action's stated data length runs
      // past the end of the bundle, so its address was read and only its data is missing; the main buttons take the kit's warning variant
      hasUnread: unread || code, showMain: !code, actionsCount: count, warning: unread || code || (PROPOSED && simFail), simFailed: simFail, iconTooltip: unread || code ? FLAG[0] : PROPOSED && simFail ? 'Likely to fail' : '',
      // "More" in the footer of the actions: the kit's own footer draws three dots, the create flow's "More" a down caret, so this is the create
      // flow's, and it opens and closes all the actions itself
      many: count > 1, expanded: (this.state.expanded || {})[t.id] || NONE, setExpanded: (v) => this.setState((s) => ({ expanded: { ...s.expanded, [t.id]: v } })),
      toggleAllLabel: ((this.state.expanded || {})[t.id] || NONE).length === count ? 'Collapse all' : 'Expand all',
      toggleAllIcon: ((this.state.expanded || {})[t.id] || NONE).length === count ? 'CHEVRON_UP' : 'CHEVRON_DOWN',
      toggleAll: () => this.setState((s) => ({ expanded: { ...s.expanded, [t.id]: ((s.expanded || {})[t.id] || NONE).length === count ? NONE : Array.from({ length: count }, (_, k) => String(k)) } })),
      flagIndex: code ? 0 : 1, flagSelector: unread ? '0xa9059cbb' : named ? '0x85a5affe' : undefined, flagTip: FLAG[1],
      // the item's alert takes #22's own wording: the kit reads it from the modules provider's copy
      codeFlag: code, flagTitle: FLAG[1], flagText: FLAG[2],
      unreadCopy: (unread || code) && kit.modulesCopy ? { copy: { ...kit.modulesCopy, proposalActionsItem: { ...kit.modulesCopy.proposalActionsItem, decodeWarningAlert: FLAG[1], decodeWarningDescription: FLAG[2] } } } : undefined,
      unreadAction: unread ? { type: 'RAW_CALLDATA', from: SAFE, to: '0x6B175474E89094C44Da98b954EedeAC495271d0F', data: '0xa9059cbb000000000000000000', value: '0', inputData: { function: 'transfer', contract: 'Dai Stablecoin', parameters: [] } }
        // the delegate call, decoded like any other action (Safe's own SignMessageLib, which is not on the app's list); the same in #23, #24 and #25
        : code ? { type: 'Unknown', from: SAFE, to: '0xd53cd0aB83D845Ac265BE939c57F53AD838012c9', data: '0x85a5affe00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000020a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90', value: '0', inputData: { function: 'signMessage', contract: 'SignMessageLib', parameters: [{ name: '_data', type: 'bytes', value: '0xa1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90' }] } } : null,
      lastSimulation: { status: simFail ? 'failed' : 'success', timestamp: when + 3600000, url: 'https://dashboard.tenderly.co/' },
      execDate: execAt,
      execBy: t.exec ? { address: ADDR[t.exec.by] || ADDR.kofi } : {},
      execHash: hx('exec' + t.id + t.nonce),
    });
  }
  // row: what the stepper's card shows of the Transactions row (its second line and status tag); a transaction being created has
  // no date and no status yet, so it takes "Draft", as a proposal being published does
  reviewTx(t, draft) {
    const c = content(t);
    const h = hashes(t);
    // SANDBOX: the card is the row: titled by what the transaction does, with the Safe and the date on its second line
    const safe = 'Northstar Council Safe';
    const now = safe + ', ' + window.GovUiKit.formatterUtils.formatDate(Date.now(), { format: window.GovUiKit.DateFormat.YEAR_MONTH_DAY_TIME });
    let row = { description: safe, statusLabel: 'Draft', statusVariant: 'neutral',
      created: { description: now, statusLabel: this.world().threshold <= 1 ? 'Executable' : 'Active', statusVariant: 'info' },
      executed: { description: now, statusLabel: 'Executed', statusVariant: 'success' } };
    let title = t.kind === 'rejection' ? 'Onchain rejection' : 'Transfer ' + says(c.amount, c.recipient);
    if (!draft) { const r = this.appRow(this.world(), t); title = r.title; row = { description: r.meta, statusLabel: r.statusLabel, statusVariant: r.statusVariant, ...(r.warning ? { icon: r.icon, iconVariant: r.iconVariant, iconTooltip: r.iconTooltip } : {}) }; }
    return { row, title, nonceText: String(t.nonce), kind: t.kind, fn: c.fn, to: c.to, value: '0', data: c.data, domainHash: DOMAIN, messageHash: h.messageHash, safeTxHash: h.safeTxHash };
  }

  // ---------------------------------------------------------- the panel's text for the selected transaction
  panel(w, t, app, canCreate) {
    const st = modelState(w, t);
    const you = w.you;
    const sv = svcSigners(w, t);
    const ch = chainSigners(w, t);
    const slot = slotOf(w, t.nonce);
    const gaps = [];
    let serviceLine;
    if (t.exec && !t.exec.viaService) serviceLine = 'absent — it never held this transaction (E8); Aragon\'s backend still lists the execution, read from the Safe\'s ExecutionSuccess event';
    else if (t.exec) serviceLine = 'executed, failed = ' + (!t.exec.ok) + ', txHash set';
    else if (t.inService) serviceLine = 'queued, ' + sv.length + ' of ' + w.threshold + ' confirmations' + (sv.length ? ' (' + sv.map(nm).join(', ') + ')' : '') + (t.proposedBy ? '; proposedBy ' + nm(t.proposedBy) : '');
    else if (t.removed) serviceLine = 'deleted — the row is gone' + (t.confs.length ? '; signature copies held: ' + t.confs.map((c) => nm(c.who)).join(', ') : '');
    else serviceLine = 'absent';
    const execLine = t.exec ? (t.exec.ok ? 'ExecutionSuccess' : 'ExecutionFailure') + ' by ' + nm(t.exec.by) : t.pending ? 'execTransaction sent by ' + nm(t.pending.by) + ', not mined' : 'not executed';
    const chainLine = execLine + '; on-chain approvals: ' + (t.onchain.length ? t.onchain.map(nm).join(', ') : 'none') + '; valid for execution: ' + ch.length + ' of ' + w.threshold;
    const slotLine = slot.state + (slot.state === 'CONSUMED' ? '' : t.nonce === w.nonce ? ', next' : ', waiting behind nonce ' + w.nonce) + (slot.members.length ? ' — ' + slot.members.map((m) => ident(m) + (m.kind === 'rejection' ? ' rejection' : m.id === t.id ? ' this one' : ' replacement')).join(', ') : '');
    const acts = [];
    if (app) {
      if (app.canApprove) acts.push('Approve transaction');
      if (app.isApproved) acts.push('Approved (disabled)');
      if (app.canExecute) acts.push('Execute Safe transaction' + (app.executeDisabled ? ' (disabled)' : ''));
      if (app.canReject) acts.push('Reject transaction');
      if (app.rejected) acts.push('Rejection signed (disabled)');
    }
    let appLine;
    if (!app) appLine = canCreate ? 'not listed; New transaction → Create Safe transaction dialog' : 'not listed';
    else if (!t.inService && t.stale) appLine = 'listed from a stale page; ' + (acts.join(', ') || 'no action');
    else appLine = 'row tagged ' + app.statusLabel + ' (readiness ' + readiness(w, t) + '); ' + (acts.length ? 'offers ' + acts.join(', ') : 'no action');
    // gaps between the model and the app
    if (!app && ['DRAFT', 'HASH_APPROVED_ONCHAIN', 'REMOVED_FROM_SERVICE'].includes(st)) gaps.push('The app lists only what Aragon\'s backend reads from the Safe service, so this transaction is not shown' + (st === 'DRAFT' ? '; the create dialog is its only view.' : '.'));
    if (st === 'FAILED' && app) gaps.push('The app tags a failed execution "Executed" in the success colour, like a success; its execute dialog reports it as "The Safe transaction could not be executed." Nothing says the nonce was used.');
    if (st === 'CANCELLED') gaps.push('Aragon\'s backend marks the transaction superseded once another one executes on its nonce and stops listing it: the app shows only the execution that used the nonce, and nothing says this transaction was cancelled.');
    if (st === 'EXECUTION_PENDING' && t.pending && t.pending.by !== you.who) gaps.push('The execution is pending on ' + nm(t.pending.by) + '\'s client only; your app cannot see it and still offers Execute.');
    if (st === 'AWAITING_CONFIRMATIONS' && app && app.canApprove && you.connected && ch.length === w.threshold - 1 && t.nonce === w.nonce) gaps.push('E16: the model lets you execute now, your confirmation implicit (msg.sender is an owner); the app only offers Approve transaction, then Execute.');
    if (st === 'AWAITING_EXECUTION' && you.connected && isOwner(w, you.who) && !sv.includes(you.who)) gaps.push('E12: the model accepts your confirmation beyond the threshold; the app offers only Execute.');
    if (st === 'AWAITING_EXECUTION' && you.connected && !isOwner(w, you.who)) gaps.push('E15: any account may execute; the app hides Execute from a connected non-owner.');
    if (st === 'AWAITING_EXECUTION' && ch.length < w.threshold) gaps.push('A stored contract signature no longer validates on chain. The service and the app still count it, so the app offers Execute; its last check before sending (isValidTransaction) fails, nothing is sent, and the dialog says "The Safe transaction could not be executed."');
    if (app && app.canReject && w.txs.some((x) => x.kind === 'rejection' && x.nonce === t.nonce && x.inService && !x.exec)) gaps.push('App bug: Reject transaction proposes the same rejection hash again. The service refuses it with 409, which the app treats as not definitive; reconciling finds none of your confirmations, so the dialog stays on "The result is not confirmed yet. Re-check before trying again." and Re-check never succeeds. Approve the rejection row instead.');
    if (t.kind === 'replacement' && app) gaps.push('The app cannot create a replacement: it queues new transactions on the next free nonce. This one came from another Safe client.');
    const dv = dimValues(w, t);
    const vary = t.id === this.sit().focus ? this.sit().vary : [];
    const dims = DIMS.map(([k, label]) => ({ cls: 'lc-dim' + (vary.includes(k) ? ' lc-dim--on' : ''), k: (vary.includes(k) ? '◆ ' : '') + label, v: dv[k] }));
    return {
      dims,
      state: st, stateShort: STATES[st][0], stateSummary: STATES[st][1],
      content: content(t).label,
      nonceLine: t.nonce + ' (Safe nonce ' + w.nonce + ')',
      serviceLine, chainLine, slotLine, appLine, gaps,
      rows: this.transitionRows(w, t, Object.assign({ canCreate }, app || {})),
    };
  }

  renderVals() {
    const w = this.world();
    const s = this.sit();
    const you = w.you;
    const rowsTx = w.txs.filter((x) => listed(x, w)).sort((a, b) => (!!a.exec - !!b.exec) || (a.exec ? b.nonce - a.nonce : a.nonce - b.nonce) || ((a.kind === 'rejection') - (b.kind === 'rejection')));
    const rowViews = rowsTx.slice(0, 3).map((t) => this.appRow(w, t));
    const show = {};
    const out = {};
    [0, 1, 2].forEach((k) => { show['r' + k] = !!rowViews[k]; out['r' + k] = rowViews[k] || {}; });
    const selId = w.txs.some((x) => x.id === this.state.sel) ? this.state.sel : s.focus;
    const selTx = this.tx(w, selId) || w.txs[0];
    const focus = this.tx(w, s.focus);
    const fst = modelState(w, focus);
    // as useWorkspaceCreateTransactionAction: shown unless the connected wallet owns no Safe in view, whatever the transactions' states
    const canCreate = !you.connected || isOwner(w, you.who);
    const createsFocus = !focus.stale && ['DRAFT', 'HASH_APPROVED_ONCHAIN', 'REMOVED_FROM_SERVICE'].includes(fst);
    const selApp = rowViews.find((r) => r.id === selTx.id) || null;
    const openIdx = rowViews.findIndex((r) => r.id === selTx.id);
    // the approve / execute dialog
    const signTx = this.tx(w, this.state.signId) || focus;
    const owner = isOwner(w, you.who);
    const signCtx = {
      inService: signTx.inService, connected: you.connected, notOwner: you.connected && !owner,
      executed: !!signTx.exec, nonceConsumed: signTx.nonce < w.nonce,
      alreadyConfirmed: you.connected && svcSigners(w, signTx).includes(you.who),
      notReady: readiness(w, signTx) !== 'READY_TO_EXECUTE',
      pendingExecution: !!signTx.appPending, pendingResult: signTx.appPending || 'pending',
    };
    let signOutcome = s.dialog === 'approve' || s.dialog === 'execute' ? s.outcome || 'ok' : 'ok';
    // signatures that no longer validate on chain: the app's pre-send check (isValidTransaction) answers REJECTED, nothing is sent, and the
    // dialog says "The Safe transaction could not be executed." - the dialog's 'reverted' outcome shows that same state
    if (this.state.signMode === 'execute' && chainSigners(w, signTx).length < w.threshold && ['ok', 'executionPending', 'innerFailure'].includes(signOutcome)) signOutcome = 'reverted';
    // the create / reject dialog
    const isRej = this.state.createKind === 'reject';
    const cn = this.state.createNonce;
    const createTx = isRej ? this.reviewTx(T({ kind: 'rejection', nonce: cn }), true) : this.state.createKind === 'new' ? this.reviewTx(T({ kind: 'other', nonce: cn }), true) : this.reviewTx(this.tx(w, this.state.createId) || focus, true);
    const createCtx = {
      connected: you.connected, notOwner: you.connected && !owner,
      nonceUsed: isRej && cn < w.nonce,
      conflict: isRej && w.txs.some((x) => x.kind === 'rejection' && x.nonce === cn && x.inService && !x.exec),
    };
    const chips = w.txs.map((x) => ({ label: ident(x) + ' ' + (x.kind === 'rejection' ? 'rejection' : x.kind === 'replacement' ? 'replacement' : 'transfer') + ' · ' + modelState(w, x), cls: 'lc-chip' + (x.id === selTx.id ? ' lc-chip--on' : ''), pick: () => this.setState({ sel: x.id }) }));
    return Object.assign(out, {
      addrEntries: addrEntries(),
      yes: true, no: false, zero: 0, one: 1, noItems: [], six: 6, two: 2, mdSize: { md: 'md' },
      show, rowCount: rowViews.length, hasRows: rowViews.length > 0, noRows: rowViews.length === 0,
      openRow: openIdx >= 0 ? 'r' + openIdx : 'r0',
      canCreate, openCreate: this.openCreate,
      emptyVotes: { heading: 'No confirmations yet', description: 'Owner confirmations appear here as they are collected.', objectIllustration: { object: 'USERS' } },
      emptyList: { heading: 'No transactions found', description: 'This will show the transactions of this account when available.', objectIllustration: { object: 'ACTION' } },
      noop: () => undefined,
      rejIllustration: { object: 'SMART_CONTRACT' },
      sit: { title: s.title, summary: s.summary, differs: s.differs },
      safeLine: 'Northstar Council Safe, ' + w.threshold + ' of ' + w.owners.length + ' (' + w.owners.map(nm).join(', ') + '), nonce ' + w.nonce,
      youLine: you.connected ? nm(you.who) + (isOwner(w, you.who) ? ', an owner' : ', not an owner') : 'no wallet connected (connects as ' + (s.connectAs === 'nonOwner' ? 'dmitri.eth, not an owner' : 'nadia.eth, an owner') + ')',
      chips, sel: this.panel(w, selTx, selApp, canCreate && createsFocus && selTx.id === focus.id),
      log: w.log.length ? w.log : ['Nothing has happened yet in this frame.'],
      reset: this.reset,
      alert: s.alert || '', signRun: this.state.autoRun && this.state.signOpen, createRun: this.state.autoRun && this.state.createOpen,
      signAsReject: !!this.state.signAsReject, signOpen: this.state.signOpen, signTx: this.reviewTx(signTx), signMode: this.state.signMode, signOutcome, signCtx,
      gateOpen: !!this.state.gate, gateLoading: this.state.gate === 'loading', gateKind: this.state.gateKind, gateClose: this.gateClose,
      signClose: this.signClose, signDone: this.signDone, signApplied: this.signApplied, connect: this.connect,
      simOpen: !!this.state.simOpen, simClose: this.simClose, simAt: Date.now(), simTotal: (rowViews.find((r) => r.id === focus.id) || {}).actionsCount || 1, simStatus: this.sit().alert === 'simFail' ? 'failed' : 'success',
      createOpen: this.state.createOpen, createTx, createDlgKind: isRej ? (this.state.createExec ? 'rejectExecute' : 'reject') : this.state.createExec ? 'createExecute' : 'create', createRejection: isRej ? { nonce: cn } : undefined,
      thresholdText: String(w.threshold), createOutcome: s.dialog === 'create' ? s.outcome || 'ok' : 'ok', createCtx,
      createClose: this.createClose, createDone: this.createDone, created: this.created,
      wizard: this.state.wizard, notWizard: !this.state.wizard, wizardExit: this.wizardExit, wizardNext: this.wizardNext,
      // #2: "Create transaction" opens a menu of "Create and execute" and "Create only"
      createItems: this.state.wizard && !isRej && this.canCreateExecute(w, cn) ? [{ label: 'Create and execute', onClick: this.wizardNextExecute }, { label: 'Create only', onClick: this.wizardNext }] : null, createMenuOpen: this.sit().id === 'draftThreshold1' && !this.state.createOpen && !this.state.createdOk, wizardCallbacks: this.wizardCallbacks,
      noop: () => {},
      wizardActions: !this.state.wizard ? [] : this.state.createKind === 'new' ? this.wizardView('400', NAME.ines, ADDR.ines) : this.wizardView('2500', NAME.lena, ADDR.lena),
    });
  }
}
const st0 = modelState;
