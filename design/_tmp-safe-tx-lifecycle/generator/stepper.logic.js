// SafeTxStepperDialog: PROPOSED. The Safe transaction dialogs rebuilt on the app's standard TransactionDialog
// (apps/app: shared/components/transactionDialog/{transactionDialogShell,transactionDialogFooter}.tsx +
// shared/components/transactionStatus/transactionStatusStep), as TxFlowDialog draws it. It replaces "Review Safe transaction"
// (SafeFlowTxDialog) and "Create Safe transaction" (SafeTransactionFlowDialog) on the proposed life cycle page only; it takes the
// same outcome / context / run / callbacks as those two, so one opener drives either. Simulated wallet, no chain.
// Two variants, by what the wallet is asked for:
//   signature    kind create | reject | approve. The owner signs a message and the Safe queue stores it. Steps: Prepare transaction,
//                Sign message (Wallet), Submit signature. No gas, no explorer link, no "Index onchain data".
//   transaction  kind execute | approveExecute | createExecute | rejectExecute (the owner's own approval is the last one needed, so one wallet
//                transaction approves or creates and executes), and approve when the owner is a contract wallet the Safe cannot check a signature of
//                (outcome unsupportedContractOwner: the approval goes on chain, as in Safe{Wallet}). The standard four steps.
// Kept from the standard dialog without change: the header, the "Switch network" card, the "Transaction not yet confirmed" card
// (transaction variant only), the step labels and their error / warning labels, the footer's labels ("Sign transaction",
// "Awaiting signature", "Resend to wallet", "Retry", the submit label while confirming, "Close") and when Close is disabled.
// What differs from the standard dialog, and why:
//   - the children slot holds the transaction instead of a proposal: the Transactions row's header as it is (icon, Safe name, number,
//     date line, status tag), with "Draft" and no date while it is being created, then its date and real status once created, as the publish dialog shows a proposal;
//   - Prepare transaction fails with "No longer executable" when the transaction went stale (executed, cancelled, deleted, no longer
//     ready, signatures no longer valid); every other prepare failure keeps "Unable to prepare transaction";
//   - signature variant: when the queue's answer is lost, the last step keeps its spinner while the app checks by itself; after a
//     while Close becomes "Continue in background", as the standard dialog does when indexing is slow (14 s there, 5 s here), and the
//     app keeps checking. No warning and no button to re-check;
//   - signature variant: the wallet step is "Sign message" (step and button) and the last step "Submit signature", since nothing goes
//     on chain; Submit signature fails with "Rejected by Safe queue" (the queue refused it);
//   - the terminal action is "Done" (the dialog sits on the Transactions page it returns to).
// Props:
//   asReject (kind approve on a rejection that is already queued, opened by Reject: the reject dialog's title and copy),
//   open, kind, tx ({ nonceText, kind } as the opener's reviewTx gives it), run (the primary action runs once prepared),
//   outcome (as SafeFlowTxDialog / SafeTransactionFlowDialog: ok, walletReject, networkReject, queueChanged, uncertain, uncertainStuck,
//   failed, loadFailed, providerUnavailable, invalidThreshold, unsupportedContractOwner, walletRequired, executionPending,
//   innerFailure, reverted), context (as those two: inService, connected, notOwner, executed, nonceConsumed, alreadyConfirmed,
//   notReady, pendingExecution, pendingResult, nonceUsed, conflict), alert (hashMismatch and the two delegate-call warnings are read: the hash is still checked
//   before anything is signed; every other review warning belongs on the page now and shows nothing here),
//   onCancel(), onDone(), onApplied(kind), onCreated({ nonceShift }), onConnect().
//   - alert codelessDelegateCall | unrecognisedDelegateCall (#24, #25): an orange card with the warning (no checkbox:
//     the sign button; on execute to an address with no code it adds that executing now does nothing.
// The "Not eligible" gate that stops a non-owner before this dialog opens is SafePermissionCheckDialog.
const COPY = {
  create: { title: 'Queue transaction', description: 'To queue the transaction, sign the message in your wallet.', submit: 'Queue transaction' },
  reject: { title: 'Reject transaction', description: 'To reject the transaction, sign the message in your wallet.', submit: 'Reject transaction' },
  approve: { title: 'Approve transaction', description: 'To approve the transaction, sign the message in your wallet.', submit: 'Approve transaction' },
  approveOnchain: { title: 'Approve transaction', description: 'To approve the transaction, confirm the onchain transaction in your wallet.', submit: 'Approve transaction' },
  execute: { title: 'Execute transaction', description: 'To execute the transaction, confirm the onchain transaction in your wallet.', submit: 'Execute transaction' },
  createExecute: { title: 'Create and execute', description: 'To create and execute the transaction, confirm the onchain transaction in your wallet.', submit: 'Create and execute' },
  rejectExecute: { title: 'Reject and execute', description: 'To reject the transaction and execute the rejection, confirm the onchain transaction in your wallet.', submit: 'Reject and execute' },
  approveExecute: { title: 'Approve and execute', description: 'To approve and execute the transaction, confirm the onchain transaction in your wallet.', submit: 'Approve and execute' },
};
const STALE = 'No longer executable';
const CODE = ['delegateTargetUnresolved', 'codelessDelegateCall', 'unrecognisedDelegateCall', 'incompleteBatch', 'simFail'];
// the warning card of each: its title, and the checkbox that enables the sign button
const WARN = {
  incompleteBatch: ['This transaction has an incomplete action', 'I understand this has an incomplete action'],
  // #59: the last simulation failed. The title is the kit's own result label
  simFail: ['Likely to fail', ''],
};
const WARN_CODE = ['Runs code from an external contract address', 'I understand this runs code from an external contract address'];
const IDLE = { acked: false, prepare: 'pending', prepareLabel: '', sign: 'idle', confirm: 'idle', confirmLabel: '', index: 'idle', done: false, tries: 0, shift: 0 };
class Component extends DCLogic {
  state = Object.assign({}, IDLE);
  timers = [];
  componentDidMount() { if (this.props.open !== false) this.start(); }
  componentDidUpdate(prev) {
    if (prev.open !== this.props.open) {
      if (this.props.open) this.start();
      else { this.clear(); this.later(() => this.setState(Object.assign({}, IDLE)), 400); }
    }
  }
  componentWillUnmount() { this.clear(); }
  clear() { this.timers.forEach((t) => clearTimeout(t)); this.timers = []; }
  later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }
  ctx() { return Object.assign({ inService: true, connected: true }, this.props.context || {}); }
  outcome() { return this.props.outcome || 'ok'; }
  kind() { return this.props.kind || 'approve'; }
  onchain() { const k = this.kind(); return k === 'execute' || k === 'approveExecute' || k === 'createExecute' || k === 'rejectExecute' || (k === 'approve' && this.outcome() === 'unsupportedContractOwner'); }
  creates() { const k = this.kind(); return k === 'create' || k === 'reject'; }
  applied(kind) { if (typeof this.props.onApplied === 'function') this.props.onApplied(kind); }
  // PREPARE: runs when the dialog opens, as in the standard dialog
  start() {
    this.clear();
    this.setState(Object.assign({}, IDLE, { base: Number((this.props.tx || {}).nonceText || 0) }));
    this.later(() => {
      const fail = this.prepareFailure();
      if (fail) return this.setState({ prepare: 'error', prepareLabel: fail });
      const c = this.ctx();
      const shift = this.kind() === 'create' && this.outcome() === 'queueChanged' ? 1 : 0;
      if (this.kind() === 'execute' && c.pendingExecution) { this.setState({ prepare: 'success', sign: 'success', shift }); this.watch(); return; }
      if (this.kind() === 'approve' && c.connected && c.alreadyConfirmed) return this.setState({ prepare: 'success', sign: 'success', confirm: 'success', done: true });
      this.setState({ prepare: 'success', shift });
      if (this.props.run) this.later(() => this.sign(), 400);
    }, 600);
  }
  prepareFailure() {
    const c = this.ctx();
    const o = this.outcome();
    const k = this.kind();
    const generic = 'Unable to prepare transaction';
    if (o === 'loadFailed') return generic;
    if (this.creates()) {
      if (c.connected && c.notOwner) return generic;
      if (k === 'reject' && c.nonceUsed) return STALE;
    } else {
      if (!c.inService || c.executed) return STALE;
      if (c.connected && c.notOwner && k !== 'execute') return generic;
      if (k === 'approve' && c.nonceConsumed) return STALE;
      if (k === 'rejectExecute' && c.nonceUsed) return STALE;
      // approve and execute: the transaction is not ready yet by definition, the sender's approval completes it
      if (k !== 'approve' && !c.pendingExecution && ((c.notReady && k === 'execute') || o === 'reverted')) return STALE;
    }
    if (['providerUnavailable', 'invalidThreshold', 'walletRequired'].includes(o) && !this.onchain()) return generic;
    if (this.props.alert === 'hashMismatch') return generic;
    return '';
  }
  // APPROVE: the wallet
  sign = () => {
    const c = this.ctx();
    if (!c.connected) { if (typeof this.props.onConnect === 'function') this.props.onConnect(); return; }
    this.clear();
    const first = this.state.tries === 0;
    this.setState({ sign: 'pending', confirm: 'idle', confirmLabel: '', tries: this.state.tries + 1 });
    this.later(() => {
      const o = this.outcome();
      if (first && (o === 'walletReject' || o === 'networkReject')) return this.setState({ sign: 'error' });
      if (this.onchain() && o === 'failed') return this.setState({ sign: 'error' });
      this.setState({ sign: 'success' });
      this.confirm();
    }, 1400);
  };
  // CONFIRM: the Safe queue (signature) or a block (transaction)
  confirm = () => {
    this.clear();
    this.setState({ confirm: 'pending', confirmLabel: '', bg: false });
    this.later(() => {
      const c = this.ctx();
      const o = this.outcome();
      if (!this.onchain()) {
        if (o === 'failed') return this.setState({ confirm: 'error', confirmLabel: 'Rejected by Safe queue' });
        // no answer: the app asks the queue by itself whether it holds the signature and keeps the spinner meanwhile; after a
        // while (5 s here) Close becomes "Continue in background" and the checks go on; 'uncertain' then finds the signature
        if (o === 'uncertain' || o === 'uncertainStuck' || c.conflict) {
          this.later(() => this.setState({ bg: true }), 5000);
          if (o === 'uncertain' && !c.conflict) this.later(() => { this.setState({ bg: false }); this.finish(); }, 10000);
          return;
        }
        return this.finish();
      }
      if (o === 'executionPending') { this.applied('submitted'); this.later(() => this.setState({ confirm: 'warning' }), 4800); return; }
      this.setState({ confirm: 'success', index: 'pending' });
      this.later(() => this.finish(), 800);
    }, 1200);
  };
  // "Continue in background": the dialog closes and the app keeps checking; here the check that would have found it is applied at once
  background = () => {
    this.clear();
    const found = this.outcome() === 'uncertain' && !this.ctx().conflict;
    if (found) this.finish();
    const fn = found ? this.props.onDone : this.props.onCancel;
    if (typeof fn === 'function') fn();
  };
  // an execution already sent (reopened later, or resent): reads what the chain did with it
  watch = () => {
    this.clear();
    this.setState({ confirm: 'pending', confirmLabel: '' });
    this.later(() => {
      const r = this.ctx().pendingResult || 'pending';
      if (r === 'success' || r === 'failure') { this.setState({ confirm: 'success', index: 'pending' }); this.later(() => this.setState({ index: 'success', done: true }), 800); return; }
      if (r === 'reverted' || r === 'dropped') return this.setState({ confirm: 'error' });
      // still not mined: the standard dialog keeps the spinner and warns after 90 s (confirmStepTimeout); shortened to 6 s here
      this.later(() => this.setState({ confirm: 'warning' }), 4800);
    }, 1200);
  };
  finish() {
    const k = this.kind();
    const o = this.outcome();
    this.setState({ confirm: 'success', index: 'success', done: true });
    if (this.creates()) { if (typeof this.props.onCreated === 'function') this.props.onCreated({ nonceShift: this.state.shift }); return; }
    // created and executed in one transaction: it never waits in the queue
    if (k === 'createExecute' || k === 'rejectExecute') { if (typeof this.props.onCreated === 'function') this.props.onCreated({ nonceShift: 0, execute: true }); return; }
    if (k === 'approve') return this.applied('approve');
    if (k === 'approveExecute') this.applied('approve');
    // mined with the inner call failed: the stepper finishes as normal and the row's status says "Failed"
    this.applied(o === 'innerFailure' ? 'executeFailure' : 'execute');
  }
  inFlight() { const s = this.state; return !s.done && (s.confirm === 'pending' || s.confirm === 'success' || s.index === 'pending'); }
  cancel = () => {
    if (this.state.bg && !this.state.done) return this.background();
    if (this.inFlight()) return;
    const s = this.state;
    const ended = s.done || s.prepare === 'error';
    const fn = ended ? this.props.onDone : this.props.onCancel;
    if (typeof fn === 'function') fn();
  };
  done = () => { if (typeof this.props.onDone === 'function') this.props.onDone(); };
  renderVals() {
    const p = this.props;
    const s = this.state;
    const k = this.kind();
    const onchain = this.onchain();
    const copy = COPY[k === 'approve' && onchain ? 'approveOnchain' : k === 'approve' && p.asReject ? 'reject' : k === 'approveExecute' && p.asReject ? 'rejectExecute' : k] || COPY.approve;
    // #24, #25: a delegate call to an address that is not Safe's batching contract. The warning sits where the standard dialog puts its
    // alert cards, and its checkbox enables the sign button (the standard footer's primaryActionDisabled)
    const codeWarning = CODE.includes(p.alert) && !this.creates() && !s.done;
    const [codeTitle, codeAck] = WARN[p.alert] || WARN_CODE;
    const codeText = p.alert === 'simFail' ? 'The last simulation of this transaction failed.' : p.alert === 'incompleteBatch' ? 'Some of an action’s data is missing, so its effects may not be what you or whoever created it intend.' : 'This action runs another contract’s code as if it were the Safe’s own.';
    const row = (label, state, extra) => Object.assign({
      label, spinner: state === 'idle' || state === 'pending', loading: state === 'pending', spinnerVariant: state === 'pending' ? 'primary' : 'neutral',
      isSuccess: state === 'success', isError: state === 'error', isWarning: state === 'warning',
      labelClass: 'tx-step__label--' + state, wallet: false, details: false,
    }, extra);
    const rows = [
      row(s.prepare === 'error' ? s.prepareLabel : 'Prepare transaction', s.prepare),
      row(s.sign === 'error' ? 'Rejected by wallet' : onchain ? 'Sign transaction' : 'Sign message', s.sign, { wallet: true }),
      row(s.confirm === 'error' ? (s.confirmLabel || 'Confirmation failed') : s.confirm === 'warning' ? 'Taking longer than expected' : onchain ? 'Confirm transaction' : 'Submit signature', s.confirm, { details: onchain && s.confirm !== 'idle' }),
    ].concat(onchain ? [row('Index onchain data', s.index)] : []);
    // the footer, as transactionDialogFooter: the active step and its state pick the label
    let primary;
    if (s.done) primary = { label: 'Done', onClick: this.done };
    else if (s.prepare === 'pending') primary = { label: copy.submit, isLoading: true };
    else if (s.prepare === 'error') primary = { label: 'Retry', iconLeft: 'RELOAD', onClick: () => this.start() };
    else if (s.sign === 'idle') primary = { label: onchain ? 'Sign transaction' : 'Sign message', onClick: this.sign, disabled: false };
    else if (s.sign === 'pending') primary = { label: 'Awaiting signature', isLoading: true };
    else if (s.sign === 'error') primary = { label: 'Resend to wallet', iconLeft: 'RELOAD', onClick: this.sign };
    else if (s.confirm === 'warning') primary = { label: 'Resend to wallet', iconLeft: 'RELOAD', onClick: () => this.setState({ retry: true }) };
    else if (s.confirm === 'error') primary = { label: 'Retry', iconLeft: 'RELOAD', onClick: onchain ? this.sign : this.confirm };
    else primary = { label: copy.submit, isLoading: true };
    const t = p.tx || {};
    const nonce = (s.base != null ? s.base : Number(t.nonceText || 0)) + s.shift;
    const isRej = k === 'reject' || k === 'rejectExecute' || t.kind === 'rejection';
    return {
      yes: true, no: false, mdSize: { md: 'md' },
      isOpen: p.open === undefined ? true : !!p.open,
      title: copy.title, description: copy.description,
      rows, primary,
      secondary: s.bg && !s.done ? { label: 'Continue in background', onClick: this.background } : { label: 'Close', onClick: this.cancel, disabled: this.inFlight() || s.done },
      // with the warning card showing, the footer's main button takes the kit's warning variant, as the button that opened the dialog
      // (the kit's Dialog.Footer has only primary and critical: a change to the kit in the app)
      codeWarning, plainFooter: !codeWarning, codeText, codeTitle, codeAck, acked: s.acked, ack: (v) => this.setState({ acked: v === true }),
      switchNetwork: this.outcome() === 'networkReject' && s.sign !== 'success',
      confirmWarning: onchain && s.confirm === 'warning',
      // the card is the Transactions row's header: icon, Safe name, number, the row's second line and its status tag (tx.row)
      card: Object.assign({ icon: isRej ? 'CLOSE' : 'BLOCKCHAIN_SMARTCONTRACT', iconVariant: isRej ? 'critical' : 'neutral', identifier: 'NCS-' + nonce },
        ((r) => ({ ...(r.icon ? { icon: r.icon, iconVariant: r.iconVariant, iconTooltip: r.iconTooltip || '' } : {}), description: r.description || '', hasDescription: !!r.description, statusLabel: r.statusLabel || '', statusVariant: r.statusVariant || 'neutral', hasTag: !!r.statusLabel }))((s.done && this.creates() && t.row && t.row.created) || (s.done && (k === 'createExecute' || k === 'rejectExecute') && t.row && t.row.executed) || t.row || { description: isRej ? 'Onchain rejection' : '' })),
      explorerHref: 'https://etherscan.io/tx/0xa0c1147dd6933d0a6f52039c00d3e23f96110a8b39350d57821f6d76450dee0c',
      // as the standard dialog: resending after the confirmation timed out first asks, in the app's RetryTransactionAlertDialog
      retryOpen: !!s.retry, retryChange: (o) => { if (!o) this.setState({ retry: false }); },
      retryAction: { label: 'Retry transaction', onClick: () => { this.setState({ retry: false }); this.watch(); } },
      retryBack: { label: 'Go back', onClick: () => this.setState({ retry: false }) },
      openChange: (o) => { if (!o) this.cancel(); },
      noFocus: (e) => e.preventDefault(),
    };
  }
}
