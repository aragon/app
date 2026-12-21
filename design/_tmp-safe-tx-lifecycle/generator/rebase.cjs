// each frame is compared with the first frame of its row; vary = the model dimensions that actually differ
const fs = require('fs');
const ROWS = [
  ['draft', 'draftThreshold1', 'hashApproved', 'removed', 'removedStale'],
  ['acSign', 'acLast', 'acDelegate', 'acApproved', 'acNonOwner', 'acDisconnected', 'acOnchain', 'acThresholdRaised', 'acOwnerRemoved'],
  ['aeReady', 'aeNotConfirmed', 'aeWaiting', 'aeBlockedEmpty', 'aeNonOwner', 'aeThresholdLowered', 'aeContractSig'],
  ['pending', 'pendingOther'],
  ['success', 'failed', 'cancelledReplaced', 'cancelledRejected', 'outside'],
  ['slotRejectionQueued', 'slotRejectionReady', 'slotReplacement'],
];
let L = fs.readFileSync(__dirname + '/logic.js', 'utf8');
const api = new Function('DCLogic', 'window', L + '\nreturn { SITUATIONS, dimValues };')(class {}, {});
const S = Object.fromEntries(api.SITUATIONS.map((x) => [x.id, x]));
const dims = (s) => { const w = s.build(); return api.dimValues(w, w.txs.find((x) => x.id === s.focus)); };
const norm = (k, v) => (k === 'confirmations' ? v.replace(/ of \d+/g, ' of T') : v);
for (const row of ROWS) row.forEach((id, i) => {
  const base = i ? row[0] : null;
  let vary = [];
  if (base) { const d = dims(S[id]), bd = dims(S[base]); vary = Object.keys(d).filter((k) => k !== 'state' && norm(k, d[k]) !== norm(k, bd[k])); }
  const re = new RegExp("(\\{ id: '" + id + "', )base: (?:null|\"\\w+\"), vary: \\[[^\\]]*\\],");
  if (!re.test(L)) throw new Error('no line for ' + id);
  L = L.replace(re, '$1base: ' + (base ? '"' + base + '"' : 'null') + ', vary: ' + JSON.stringify(vary) + ',');
});
fs.writeFileSync(__dirname + '/logic.js', L);
fs.writeFileSync(__dirname + '/rows.json', JSON.stringify(ROWS));
console.log('rebased');
