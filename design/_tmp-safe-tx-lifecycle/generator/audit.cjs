const fs = require('fs');
const src = fs.readFileSync(__dirname + '/logic.js', 'utf8');
const api = new Function('DCLogic', 'window', src + '\nreturn { SITUATIONS, dimValues, modelState, DIMS };')(class {}, {});
const ROWS_UNUSED = [
  ['draft', 'draftThreshold1', 'hashApproved', 'removed', 'removedStale'],
  ['acDelegate', 'acSign', 'acApproved', 'acNonOwner', 'acDisconnected', 'acOnchain', 'acThresholdRaised', 'acOwnerRemoved'],
  ['aeReady', 'aeNotConfirmed', 'aeWaiting', 'aeBlockedEmpty', 'aeNonOwner', 'aeThresholdLowered', 'aeContractSig'],
  ['pending', 'pendingOther'],
  ['success', 'failed', 'cancelledReplaced', 'cancelledRejected', 'outside'],
  ['slotRejectionQueued', 'slotRejectionReady', 'slotReplacement'],
];
const S = Object.fromEntries(api.SITUATIONS.map((x) => [x.id, x]));
const norm = (k, v) => (k === 'confirmations' ? v.replace(/ of \d+/g, ' of T') : v);
let problems = 0;
for (const s of api.SITUATIONS) {
  const w = s.build(); const d = api.dimValues(w, w.txs.find((x) => x.id === s.focus));
  if (!s.base) { console.log(s.id.padEnd(20), d.state.padEnd(24), 'BASELINE'); continue; }
  const b = S[s.base]; const bw = b.build(); const bd = api.dimValues(bw, bw.txs.find((x) => x.id === b.focus));
  const diff = Object.keys(d).filter((k) => k !== 'state' && norm(k, d[k]) !== norm(k, bd[k]));
  const undeclared = diff.filter((k) => !s.vary.includes(k));
  const unused = s.vary.filter((k) => !diff.includes(k));
  console.log(s.id.padEnd(20), d.state.padEnd(24), 'vs', s.base.padEnd(18), 'differs:', diff.join(',') || '-', undeclared.length ? ' UNDECLARED:' + undeclared : '', unused.length ? ' DECLARED-BUT-SAME:' + unused : '');
  if (undeclared.length || unused.length) { problems++; diff.concat(unused).forEach((k) => console.log('     ', k, '|', bd[k], '→', d[k])); }
}
console.log('problems', problems);
