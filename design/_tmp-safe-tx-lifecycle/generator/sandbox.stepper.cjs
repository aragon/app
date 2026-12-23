// SANDBOX fork of the stepper: the same dialog, its card titled by what the transaction does (tx.title), as the sandbox's rows are.
const fs = require('fs');
const D = '/home/user/app/design/canvas/';
let s = fs.readFileSync(D + 'SafeTxStepperDialog.dc.html', 'utf8');
const sub = (a, b) => { if (s.split(a).length !== 2) throw new Error('expected once: ' + a); s = s.replace(a, () => b); };
sub('icon-tooltip="{{card.iconTooltip}}" title="Northstar Council Safe"', 'icon-tooltip="{{card.iconTooltip}}" title="{{cardTitle}}"');
sub('      card: Object.assign({ icon: isRej', "      cardTitle: (this.props.tx || {}).title || 'Northstar Council Safe',\n      card: Object.assign({ icon: isRej");
sub('.sts-card{', '.ws-sum-host .ws-summary__title{flex-wrap:wrap}\n.ws-sum-host .ws-summary__title>span:first-child,.ws-sum-host .ws-summary__description{overflow:visible;text-align:left;white-space:normal}\n.sts-card{');
fs.writeFileSync(D + 'SafeTxStepperDialogSandbox.dc.html', s);
console.log('stepper fork written');
