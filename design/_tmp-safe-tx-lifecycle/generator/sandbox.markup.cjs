// Writes the markup half of design/canvas/SafeTxLifecycle.dc.html; the script half is read from logic.js.
const fs = require('fs');
const K = 'component-from-global-scope="GovUiKit.';
const SUF = ''; // SANDBOX: a fork of markup.cjs + logic.js. It writes only SafeTxLifecycleSandbox.dc.html
const summary = (r, icon, variant, tip) => `<dc-import name="WsListItemSummary" icon="{{${r}.${icon}}}" icon-variant="{{${r}.${variant}}}" ${tip ? `icon-tooltip="{{${r}.iconTooltip}}" ` : ''}title="{{${r}.title}}" identifier="{{${r}.summaryIdentifier}}" description="{{${r}.meta}}" tag-label="{{${r}.statusLabel}}" tag-variant="{{${r}.statusVariant}}" hint-size="100%,48px"></dc-import>`;
const action = (r, a, n, say) => `<div class="ws-sb-act"><span class="ws-sb-say">{{${r}.${say}}}</span><x-import component-from-global-scope="ActionViews.Item" action="{{${r}.${a}}}" action-function-selector="{{${r}.selector}}" chain-id="{{one}}" index="{{${n}}}" read-only="{{yes}}"></x-import></div>`;
const heading = (r) => `<span class="ws-sb-title"><x-import ${K}Heading" size="h4">Actions</x-import><span class="ws-sb-count">{{${r}.actionTotal}}</span></span>`;
const row = (k) => {
  const r = 'r' + k;
  return `<sc-if value="{{show.${r}}}" hint-placeholder-val="{{${k === 0 ? 'true' : 'false'}}}"><x-import ${K}Accordion.Item" value="${r}"><x-import ${K}Accordion.ItemHeader"><div class="ws-sum-host ws-sb-closed">${summary(r, 'icon', 'iconVariant', true)}</div><div class="ws-sum-host ws-sb-open">${summary(r, 'openIcon', 'openIconVariant', false)}</div></x-import><x-import ${K}Accordion.ItemContent"><div class="ws-sb-tx">
<section class="ws-sb-sec" aria-label="Actions">
<sc-if value="{{${r}.hasActions}}" hint-placeholder-val="{{true}}"><div class="ws-sb-list"><x-import ${K}ProposalActions.Root" actions-count="{{${r}.actionsCount}}">
<x-import ${K}ProposalActions.Footer" class-name="ws-sb-tools" dropdown-items="{{dropdownItems}}"><div class="ws-sb-head">${heading(r)}<sc-if value="{{${r}.canSimulate}}" hint-placeholder-val="{{true}}"><x-import ${K}Button" variant="secondary" size="md" on-click="{{${r}.simulate}}">Simulate transaction</x-import></sc-if></div></x-import>
<sc-if value="{{${r}.simWarning}}" hint-placeholder-val="{{false}}"><div class="ws-sb-alert"><x-import ${K}AlertCard" message="Likely to fail" variant="warning">The last simulation of this transaction failed.</x-import></div></sc-if>
<x-import ${K}ProposalActions.Container" empty-state-description=""><sc-if value="{{${r}.showMain}}" hint-placeholder-val="{{true}}">${action(r, 'action', 'zero', 'say0')}</sc-if><sc-if value="{{${r}.extra1}}" hint-placeholder-val="{{false}}">${action(r, 'action1', 'one', 'say1')}</sc-if><sc-if value="{{${r}.extra2}}" hint-placeholder-val="{{false}}">${action(r, 'action2', 'two', 'say2')}</sc-if><sc-if value="{{${r}.hasUnread}}" hint-placeholder-val="{{false}}"><sc-if value="{{${r}.codeFlag}}" hint-placeholder-val="{{false}}"><div class="ws-flag-src" style="display:none"><x-import ${K}Icon" icon="WARNING" size="md" class-name="icon-warning-primary"></x-import><div class="ws-flag-alert"><x-import ${K}AlertCard" message="{{${r}.flagTitle}}" variant="warning">{{${r}.flagText}}</x-import></div></div></sc-if><div class="ws-unread"><x-import ${K}GukModulesProvider" values="{{${r}.unreadCopy}}"><x-import ${K}ProposalActions.Item" action="{{${r}.unreadAction}}" action-function-selector="{{${r}.flagSelector}}" chain-id="{{one}}" index="{{${r}.flagIndex}}" read-only="{{yes}}"></x-import></x-import></div></sc-if></x-import></x-import></div></sc-if>
<sc-if value="{{${r}.isRejection}}" hint-placeholder-val="{{false}}"><div class="ws-sb-head ws-sb-head--plain">${heading(r)}</div><p class="ws-sb-none type-body--unstepped text-surface-secondary">This transaction performs no action. Executing it uses up its Safe nonce, so any other transaction queued on that nonce can no longer be executed.</p></sc-if>
<sc-if value="{{${r}.actionsError}}" hint-placeholder-val="{{false}}"><div class="ws-sb-head ws-sb-head--plain">${heading(r)}</div><div class="ws-sb-alert"><x-import ${K}AlertInline" message="The actions of this transaction could not be loaded. Try again later." variant="critical"></x-import></div></sc-if>
<sc-if value="{{${r}.actionsLoading}}" hint-placeholder-val="{{false}}"><div class="ws-sb-head ws-sb-head--plain">${heading(r)}</div><div class="ws-sb-list"><x-import ${K}ProposalActions.Root" actions-count="{{one}}" is-loading="{{yes}}"><x-import ${K}ProposalActions.Container" empty-state-description=""></x-import></x-import></div></sc-if>
</section>
<sc-if value="{{${r}.showCard}}" hint-placeholder-val="{{true}}"><section class="ws-sb-sec" aria-label="Approvals"><dc-import name="SafeTxVotingCardSandbox" v="{{${r}}}" hint-size="100%,120px"></dc-import></section></sc-if>
<section class="ws-sb-sec ws-sb-facts" aria-label="Transaction">
<div class="ws-sb-log"><sc-for list="{{${r}.log}}" as="e"><div class="{{e.cls}}"><span class="ws-sv-log-dot"></span><span class="ws-sv-log-text">{{e.text}} {{e.who}}</span><span class="ws-sv-log-date">{{e.date}}</span></div></sc-for></div>
<div class="ws-sb-toggle"><x-import ${K}Button" variant="ghost" size="sm" icon-right="{{${r}.factsIcon}}" on-click="{{${r}.toggleFacts}}">Transaction details</x-import></div>
<sc-if value="{{${r}.factsOpen}}" hint-placeholder-val="{{false}}"><x-import ${K}DefinitionList.Container"><sc-for list="{{${r}.settings}}" as="it"><x-import ${K}DefinitionList.Item" term="{{it.term}}" description="{{it.description}}" copy-value="{{it.copyValue}}" link="{{it.link}}">{{it.definition}}</x-import></sc-for></x-import></sc-if>
</section>
</div></x-import></x-import></sc-if>`;
};
const logic = fs.readFileSync(__dirname + '/sandbox.logic.js', 'utf8');
const props = {
  situation: { editor: 'enum', options: '__SITUATIONS__', default: 'acSign' },
  $preview: { width: 1440, height: 900 },
};
const situations = JSON.parse(fs.readFileSync(__dirname + '/situations.json', 'utf8')).concat('batch');
props.situation.options = situations;
const OLD_DIALOGS = `<dc-import name="SafeFlowTxDialog${SUF}" open="{{signOpen}}" tx="{{signTx}}" mode="{{signMode}}" outcome="{{signOutcome}}" alert="{{alert}}" run="{{signRun}}" context="{{signCtx}}" on-cancel="{{signClose}}" on-done="{{signDone}}" on-applied="{{signApplied}}" on-connect="{{connect}}" hint-size="0px,0px"></dc-import>
<sc-if value="{{createOpen}}" hint-placeholder-val="{{false}}">
<dc-import name="SafeTransactionFlowDialog${SUF}" tx="{{createTx}}" rejection="{{createRejection}}" threshold="{{thresholdText}}" outcome="{{createOutcome}}" alert="{{alert}}" run="{{createRun}}" context="{{createCtx}}" on-cancel="{{createClose}}" on-done="{{createDone}}" on-created="{{created}}" on-connect="{{connect}}" hint-size="0px,0px"></dc-import>
</sc-if>`;
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Safe transaction life cycle (sandbox)</title>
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
.ws-sum-host{flex:1 1 0;min-width:0}
/* SANDBOX. One card per transaction, and no card inside it. A line across the whole card starts a new part (what it does, approving it,
   its record); a shorter line, inside a part, separates items of the same kind (actions). The record has a quiet background: it is
   reference, not something to act on */
.pt-inset-tight--fixed-4:has(.ws-sb-tx){padding:0}
.ws-sb-tx{display:flex;flex-direction:column;width:100%;min-width:0}
.ws-sb-sec{border-top:1px solid var(--color-neutral-200);padding:16px}
.ws-sb-tools{flex-direction:row!important;align-items:center}
.ws-sb-head{display:flex;flex:1 1 0;min-width:0;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
.ws-sb-head--plain{min-height:40px}
.ws-sb-title{display:inline-flex;align-items:baseline;gap:8px}
.ws-sb-count{color:var(--color-neutral-500);font-size:16px;line-height:1.5}
.ws-sb-alert{padding:12px 0 4px}
.ws-sb-none{margin:0}
.ws-sb-list>*>.flex.flex-col,.ws-sb-list .flex.grow.flex-col{gap:0;row-gap:0}
/* an action is a line of the list, not a card beside it */
.ws-sb-list [class*="shadow-raised"][class*="overflow-hidden"]{border-width:0;border-radius:0;box-shadow:none}
.ws-sb-list [class*="shadow-raised"][class*="overflow-hidden"] h3{background:none}
.ws-sb-list [class*="shadow-raised"][class*="overflow-hidden"] h3>button{padding-left:0;padding-right:0}
.ws-sb-list [class*="shadow-raised"][class*="overflow-hidden"]>[data-state]:not(h3){padding-left:0;padding-right:0}
.ws-sb-act,.ws-unread{position:relative}
.ws-sb-list .flex.grow.flex-col>.ws-sb-act~.ws-sb-act,.ws-sb-list .flex.grow.flex-col>.ws-sb-act~.ws-unread{border-top:1px solid var(--color-neutral-100)}
.ws-sb-list .ws-sb-act:last-child,.ws-sb-list .ws-unread:last-child{margin-bottom:-16px}
.ws-sb-say:empty{display:none!important}
.ws-sb-say{display:block;position:relative;z-index:1;padding-top:16px;margin-bottom:-12px;font-size:16px;line-height:1.5;color:var(--color-neutral-800);pointer-events:none}
@media (min-width:900px){.ws-sb-say{position:absolute;z-index:1;right:44px;top:14px;padding:0;margin:0;text-align:right}}
.ws-sb-facts{display:flex;flex-direction:column;gap:4px;background:var(--color-neutral-50)}
.ws-sb-facts>.ws-sb-log{padding-top:0}
.ws-sb-toggle{margin-left:-12px}
/* the title is what the transaction does, so it wraps where there is no room; it is never cut */
[data-state]>button:has(>* .ws-sb-open),[data-state]>button:has(.ws-sb-open){min-width:0}
.ws-sum-host .ws-summary__title{flex-wrap:wrap}
.ws-sum-host .ws-summary__title>span:first-child,.ws-sum-host .ws-summary__description{overflow:visible;text-align:left;white-space:normal}
@media (max-width:640px){.ws-sb-tools{align-items:flex-end}}
[data-state="open"]>button .ws-sb-closed,[data-state="closed"]>button .ws-sb-open{display:none}
/* a definition-list value while it loads, as the kit's ActionSimulation shows "Simulating" */
.ws-loading-value{display:flex;align-items:center;gap:8px;color:var(--guk-text-accent-primary)}
.ws-sum-host>*{display:block;width:100%}
/* the panel sits above the dialog's blurred overlay (z 20) and the dialog (z 30), so it stays readable while a dialog is open */
.lc-shell{display:flex;align-items:stretch;min-height:100vh;background:var(--guk-color-neutral-50, #f7f8fa)}
.lc-app{flex:1 1 auto;min-width:0}
.lc-panel{flex:0 0 400px;box-sizing:border-box;z-index:40;max-height:100vh;overflow-y:auto;position:sticky;top:0;align-self:flex-start;padding:20px;background:#fffbe8;border-left:2px dashed #c9a227;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:18px;color:#3a3220}
.lc-panel h2{margin:0 0 2px;font-size:15px;line-height:22px;font-family:inherit}
.lc-panel h3{margin:16px 0 6px;font-size:12px;line-height:18px;text-transform:uppercase;letter-spacing:.04em;color:#8a6d12}
.lc-panel p{margin:0 0 6px}
.lc-kicker{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#8a6d12;margin-bottom:6px}
.lc-state{display:inline-block;padding:1px 6px;border-radius:4px;background:#3a3220;color:#fffbe8;font-weight:600}
.lc-chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
.lc-chip{border:1px solid #c9a227;background:#fff;border-radius:4px;padding:2px 6px;font:inherit;cursor:pointer;color:inherit}
.lc-chip--on{background:#3a3220;color:#fffbe8;border-color:#3a3220}
.lc-row{border-top:1px solid #ecdca0;padding:6px 0;display:flex;flex-direction:column;gap:3px}
.lc-row__head{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}
.lc-row__label{font-weight:600}
.lc-row__note{color:#6b5a2a}
.lc-row--off .lc-row__label{color:#9a8a5a;font-weight:400}
.lc-btn{border:1px solid #3a3220;background:#3a3220;color:#fffbe8;border-radius:4px;padding:2px 8px;font:inherit;cursor:pointer;white-space:nowrap}
.lc-btn[disabled]{background:transparent;color:#9a8a5a;border-color:#d8c88a;cursor:default}
.lc-gap{background:#fff1d6;border-left:3px solid #d08700;padding:4px 8px;margin:4px 0}
.lc-dl{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;margin:0}
.lc-dl dt{color:#8a6d12}
.lc-dl dd{margin:0}
.lc-log{color:#6b5a2a}
.lc-empty{padding:24px 0}
.lc-differs{background:#3a3220;color:#fffbe8;padding:6px 8px;border-radius:4px;margin:8px 0}
.lc-dim{display:grid;grid-template-columns:128px 1fr;gap:8px;padding:3px 4px;border-top:1px solid #ecdca0}
.lc-dim__k{color:#8a6d12}
.lc-dim--on{background:#ffe9a8;font-weight:600}
.lc-dim--on .lc-dim__k{color:#3a3220}
@media (max-width: 900px){.lc-shell{flex-direction:column}.lc-panel{flex:none;width:100%;max-height:none;position:relative;border-left:0;border-top:2px dashed #c9a227}}
</style>
</helmet>
<x-import ${K}GukModulesProvider">
<x-import ${K}AddressResolutionProvider" entries="{{addrEntries}}">
<div class="lc-shell">
<div class="lc-app">
<sc-if value="{{wizard}}" hint-placeholder-val="{{false}}">
<div class="app-page" onClick="{{wizardExit}}">
<dc-import name="WizardNav" exit-href="#" wizard-name="Create transaction" hint-size="100%,91px"></dc-import>
<main class="wizard-main">
<div class="wizard-form">
<dc-import name="WizardProgress" step="{{one}}" total="{{one}}" hint-size="100%,36px"></dc-import>
<div class="wizard-step wizard-step--compact">
<dc-import name="SafeTransactionFlowActions" actions="{{wizardActions}}" contract="{{no}}" open-request="{{zero}}" callbacks="{{wizardCallbacks}}" hint-size="100%,500px"></dc-import>
<div class="wizard-step__footer">
<dc-import name="WizardActions" is-last="{{yes}}" is-invalid="{{no}}" disabled="{{no}}" submit-label="Create transaction" submit-items="{{createItems}}" menu-open="{{createMenuOpen}}" has-actions="{{yes}}" simulate-label="Simulate transaction" on-simulate="{{wizardNext}}" on-download="{{noop}}" on-remove-all="{{noop}}" on-next="{{wizardNext}}" hint-size="100%,48px"></dc-import>
</div>
</div>
</div>
</main>
</div>
</sc-if>
<sc-if value="{{notWizard}}" hint-placeholder-val="{{true}}">
<div class="page-container">
<div class="app-container page-content">
<main class="page-main page-main--titled">
<header class="page-main__header">
<x-import ${K}Heading" size="h1">Transactions</x-import>
<sc-if value="{{canCreate}}" hint-placeholder-val="{{false}}"><x-import ${K}Button" variant="primary" size="md" icon-left="PLUS" on-click="{{openCreate}}">New transaction</x-import></sc-if>
</header>
<sc-if value="{{hasRows}}" hint-placeholder-val="{{true}}">
<x-import ${K}DataList.Root" entity-label="Transactions" items-count="{{rowCount}}" page-size="{{six}}" state="idle">
<x-import ${K}Accordion.Container" is-multi="{{no}}" default-value="{{openRow}}">
<x-import ${K}DataList.Container">
${[0, 1, 2].map(row).join('\n')}
</x-import>
</x-import>
</x-import>
</sc-if>
<sc-if value="{{noRows}}" hint-placeholder-val="{{false}}">
<x-import ${K}DataList.Root" entity-label="Transactions" items-count="{{zero}}" page-size="{{six}}" state="idle"><x-import ${K}DataList.Container" empty-state="{{emptyList}}"></x-import></x-import>
</sc-if>
</main>
</div>
</div>
</sc-if>
</div>
<aside class="lc-panel">
<div class="lc-kicker">Life cycle model · not app UI</div>
<h2>{{sit.title}}</h2>
<p class="lc-differs">◆ {{sit.differs}}</p>
<p>{{sit.summary}}</p>
<dl class="lc-dl">
<dt>Safe</dt><dd>{{safeLine}}</dd>
<dt>You</dt><dd>{{youLine}}</dd>
</dl>
<h3>Transactions</h3>
<div class="lc-chips">
<sc-for list="{{chips}}" as="c"><button type="button" class="{{c.cls}}" onClick="{{c.pick}}">{{c.label}}</button></sc-for>
</div>
<h3>State dimensions (◆ = what this frame varies)</h3>
<sc-for list="{{sel.dims}}" as="d"><div class="{{d.cls}}"><span class="lc-dim__k">{{d.k}}</span><span>{{d.v}}</span></div></sc-for>
<p style="margin-top:8px"><span class="lc-state">{{sel.state}}</span> {{sel.stateShort}}</p>
<p>{{sel.stateSummary}}</p>
<dl class="lc-dl">
<dt>Content</dt><dd>{{sel.content}}</dd>
<dt>Service</dt><dd>{{sel.serviceLine}}</dd>
<dt>Chain</dt><dd>{{sel.chainLine}}</dd>
<dt>In the app</dt><dd>{{sel.appLine}}</dd>
</dl>
<sc-for list="{{sel.gaps}}" as="g"><div class="lc-gap">{{g}}</div></sc-for>
<h3>Transitions from {{sel.state}} (lifecycle.yaml)</h3>
<sc-for list="{{sel.rows}}" as="t">
<div class="{{t.cls}}">
<div class="lc-row__head"><span class="lc-row__label">{{t.label}}</span><sc-if value="{{t.hasButton}}" hint-placeholder-val="{{false}}"><button type="button" class="lc-btn" disabled="{{t.disabled}}" onClick="{{t.run}}">{{t.button}}</button></sc-if></div>
<span class="lc-row__note">{{t.note}}</span>
</div>
</sc-for>
<h3>Log</h3>
<sc-for list="{{log}}" as="l"><p class="lc-log">{{l}}</p></sc-for>
<p><button type="button" class="lc-btn" onClick="{{reset}}">Reset this situation</button></p>
</aside>
</div>
${SUF ? OLD_DIALOGS : `<sc-if value="{{gateOpen}}" hint-placeholder-val="{{no}}"><dc-import name="SafePermissionCheckDialog" kind="{{gateKind}}" loading="{{gateLoading}}" on-close="{{gateClose}}" hint-size="0px,0px"></dc-import></sc-if>
<sc-if value="{{simOpen}}" hint-placeholder-val="{{false}}"><dc-import name="CreateProposalFlowSimulateDialog" open="{{yes}}" review="{{yes}}" status="{{simStatus}}" total-actions="{{simTotal}}" timestamp="{{simAt}}" on-close="{{simClose}}" on-continue="{{simClose}}" hint-size="0px,0px"></dc-import></sc-if>
<dc-import name="SafeTxStepperDialogSandbox" open="{{signOpen}}" kind="{{signMode}}" as-reject="{{signAsReject}}" tx="{{signTx}}" outcome="{{signOutcome}}" alert="{{alert}}" run="{{signRun}}" context="{{signCtx}}" on-cancel="{{signClose}}" on-done="{{signDone}}" on-applied="{{signApplied}}" on-connect="{{connect}}" hint-size="0px,0px"></dc-import>
<sc-if value="{{createOpen}}" hint-placeholder-val="{{false}}">
<dc-import name="SafeTxStepperDialogSandbox" kind="{{createDlgKind}}" tx="{{createTx}}" outcome="{{createOutcome}}" alert="{{alert}}" run="{{createRun}}" context="{{createCtx}}" on-cancel="{{createClose}}" on-done="{{createDone}}" on-created="{{created}}" on-connect="{{connect}}" hint-size="0px,0px"></dc-import>
</sc-if>`}
</x-import>
</x-import>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='${JSON.stringify(props)}'>
const PROPOSED = ${SUF ? 'false' : 'true'};
${logic}</script>
</body>
</html>
`;
fs.writeFileSync('/home/user/app/design/canvas/SafeTxLifecycleSandbox.dc.html', html);
console.log('written', html.length);
