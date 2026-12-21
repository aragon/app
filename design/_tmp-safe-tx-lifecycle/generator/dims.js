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
  if (t.exec && !t.exec.viaService) lives = 'chain only: executed without the service, which never shows it';
  else if (t.exec) lives = 'the service (executed) and the chain';
  else if (t.inService) lives = 'the service queue';
  else if (t.removed) lives = 'nowhere in the service (deleted); signature copies still valid';
  else if (t.onchain.length) lives = 'chain only: approveHash, no service row';
  else lives = 'your browser only';
  const tagOf = (o) => (t.onchain.includes(o) ? ' on chain' : t.confs.some((c) => c.who === o && c.type === 'contract') ? ' contract' : '');
  let conf;
  if (t.exec) conf = sv.length + ' of ' + w.threshold + ' used by the execution' + (sv.length ? ' (' + sv.map((o) => nm(o) + tagOf(o)).join(', ') + ')' : '');
  else if (t.inService) conf = sv.length + ' of ' + w.threshold + ' held by the service' + (sv.length ? ' (' + sv.map((o) => nm(o) + tagOf(o)).join(', ') + ')' : '') + (ch.length !== sv.length ? '; ' + ch.length + ' still valid on chain' : '');
  else conf = ch.length + ' of ' + w.threshold + ' outside the service' + (ch.length ? ' (' + ch.map((o) => nm(o) + (t.onchain.includes(o) ? ' on chain' : ' off chain')).join(', ') + ')' : '');
  const nonce = t.nonce < w.nonce ? t.nonce + ': used (Safe nonce ' + w.nonce + ')' : t.nonce === w.nonce ? t.nonce + ': next (Safe nonce ' + w.nonce + ')' : t.nonce + ': waiting behind nonce ' + w.nonce;
  const kinds = slot.members.map((m) => (m.id === t.id ? 'this ' + (m.kind === 'rejection' ? 'rejection' : 'transaction') : (m.kind === 'rejection' ? 'a rejection' : 'a replacement') + ' (' + svcSigners(w, m).length + ' of ' + w.threshold + ')'));
  const winner = w.txs.find((x) => x.exec && x.nonce === t.nonce);
  let slotText = slot.state + (kinds.length ? ': ' + kinds.join(' + ') : '') + (slot.state === 'CONSUMED' && winner ? ' by ' + (winner.id === t.id ? 'this transaction' : winner.kind === 'rejection' ? 'a rejection' : 'a replacement') : '');
  if (t.nonce > w.nonce) { const lower = slotOf(w, w.nonce); slotText += '; next slot (' + w.nonce + ') is ' + lower.state; }
  const execution = t.exec ? 'mined, ' + (t.exec.ok ? 'ExecutionSuccess' : 'ExecutionFailure') : t.pending ? 'sent from ' + (t.pending.by === you.who ? 'your' : nm(t.pending.by) + "'s") + ' client, not mined' : 'none';
  const wallet = !you.connected ? 'not connected' : isOwner(w, you.who) ? nm(you.who) + ', an owner, ' + (sv.includes(you.who) ? 'has confirmed' : 'has not confirmed') : nm(you.who) + ', not an owner';
  return {
    state: modelState(w, t), lives, confirmations: conf, nonce, slot: slotText, execution,
    safe: w.threshold + ' of ' + w.owners.length + ' (' + w.owners.map(nm).join(', ') + ')',
    wallet, page: t.stale ? 'stale: loaded before the last change' : 'up to date',
  };
};
