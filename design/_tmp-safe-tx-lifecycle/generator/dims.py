import json
p='logic.js'
s=open(p).read()
V={
'draft':(['lives'],"Baseline of this row: built in your browser, nothing shared."),
'draftThreshold1':(['safe'],"Same as DRAFT, but the Safe needs 1 confirmation, so proposing lands in AWAITING_EXECUTION."),
'hashApproved':(['lives','confirmations'],"Same transfer, not proposed, but one owner approved its hash on chain."),
'removed':(['lives'],"Same transfer, proposed and then deleted: the service has no row, the signature copies stay valid."),
'removedStale':(['page'],"Same as REMOVED_FROM_SERVICE, but your page loaded before the deletion and still lists the row."),
'acDelegate':(['confirmations'],"Baseline of this row: in the queue with 0 confirmations (a delegate's proposal stores none)."),
'acSign':(['confirmations'],"1 of 2, not yours: your approval is the one that meets the threshold."),
'acApproved':(['confirmations','wallet'],"1 of 2, and the one is yours: nothing left for you to do."),
'acNonOwner':(['wallet'],"Same as 1 of 2, but the connected wallet is not an owner."),
'acDisconnected':(['wallet'],"Same as 1 of 2, but no wallet is connected."),
'acOnchain':(['confirmations'],"Same as 1 of 2, but the one confirmation is an on-chain approveHash."),
'acThresholdRaised':(['safe'],"2 confirmations, but the threshold was raised to 3 after they were given."),
'acOwnerRemoved':(['safe','confirmations'],"2 confirmations were given, but one signer was removed as an owner, so 1 counts."),
'aeReady':(['nonce'],"Baseline of this row: threshold met, your confirmation included, nonce is next."),
'aeNotConfirmed':(['confirmations','wallet'],"Same, but the 2 confirmations are other owners'; yours is not among them."),
'aeWaiting':(['nonce','slot'],"Same, but on nonce 13 while nonce 12 holds another queued transaction."),
'aeBlockedEmpty':(['nonce','slot'],"Same, but on nonce 13 while nothing is queued on nonce 12 (an EMPTY slot that is next)."),
'aeNonOwner':(['wallet'],"Same, but the connected wallet is not an owner."),
'aeThresholdLowered':(['safe'],"1 confirmation, but the threshold was lowered to 1, so it is enough."),
'aeContractSig':(['confirmations'],"2 of 2 in the service, but one is a contract signature that no longer validates on chain."),
'pending':(['execution'],"Baseline of this row: AWAITING_EXECUTION plus an execution you sent, not mined yet."),
'pendingOther':(['execution'],"Same, but the execution was sent from kofi-mensah.eth's client, so your app does not know."),
'success':(['execution'],"Baseline of this row: mined with ExecutionSuccess."),
'failed':(['execution'],"Same, but mined with ExecutionFailure (inner call failed, nonce still used)."),
'cancelledReplaced':(['execution','slot'],"Not executed: another transfer on the same nonce was mined (the winner was a replacement)."),
'cancelledRejected':(['execution','slot'],"Not executed: a rejection on the same nonce was mined (the winner was a rejection)."),
'outside':(['lives'],"Mined with ExecutionSuccess, but never in the service."),
'slotStartRejection':(['slot'],"Baseline of this row: slot SINGLE (one transaction on nonce 12)."),
'slotRejectionQueued':(['slot'],"Slot CONFLICT: a rejection (below threshold) competes with the transfer."),
'slotRejectionReady':(['slot'],"Slot CONFLICT: the rejection has met its threshold and can consume the nonce."),
'slotReplacement':(['slot'],"Slot CONFLICT: a replacement (a different transfer), not a rejection, competes."),
}
for k,(vary,diff) in V.items():
    a="{ id: '%s', title: "%k
    assert a in s,k
    s=s.replace(a,"{ id: '%s', vary: %s, differs: %s, title: "%(k,json.dumps(vary),json.dumps(diff)),1)
dims=open('dims.js').read()
s=s.replace("class Component extends DCLogic {",dims+"class Component extends DCLogic {",1)
a="    return {\n      state: st, stateShort: STATES[st][0], stateSummary: STATES[st][1],"
assert a in s
s=s.replace(a,"    const dv = dimValues(w, t);\n    const vary = t.id === this.sit().focus ? this.sit().vary : [];\n    const dims = DIMS.map(([k, label]) => ({ cls: 'lc-dim' + (vary.includes(k) ? ' lc-dim--on' : ''), k: (vary.includes(k) ? '◆ ' : '') + label, v: dv[k] }));\n    return {\n      dims,\n      state: st, stateShort: STATES[st][0], stateSummary: STATES[st][1],")
a="      sit: { title: s.title, summary: s.summary },"
assert a in s
s=s.replace(a,"      sit: { title: s.title, summary: s.summary, differs: s.differs },")
# reorg fallback for worlds that start executed
a="""      if (!w.history.length) return { error: 'Nothing to reorg.' };
      return { actor: 'the chain', how: 'reorgs the block out', restore: true };"""
assert a in s
s=s.replace(a,"""      if (w.history.length) return { actor: 'the chain', how: 'reorgs the block out', restore: true };
      // a frame that starts executed has no recorded history: undo the execution on the last used nonce
      const n = w.nonce - 1;
      w.txs.forEach((x) => { if (x.nonce === n && x.exec) x.exec = null; });
      w.txs = w.txs.filter((x) => !(x.id === 'x' + n));
      w.nonce = n;
      return { actor: 'the chain', how: 'reorgs the block with the execution on nonce ' + n + ' out' };""")
open(p,'w').write(s)
