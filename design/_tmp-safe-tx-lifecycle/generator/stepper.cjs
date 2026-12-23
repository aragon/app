// Writes design/canvas/SafeTxStepperDialog.dc.html: the Safe transaction stepper of the proposed page.
const fs = require('fs');
const K = 'component-from-global-scope="GovUiKit.';
const kinds = ['create', 'reject', 'approve', 'execute', 'approveExecute', 'createExecute', 'rejectExecute'];
const props = {
  open: { editor: 'boolean', default: true },
  kind: { editor: 'enum', options: kinds, default: 'approve' },
  asReject: { editor: 'boolean', default: false },
  tx: { editor: null },
  outcome: { editor: 'enum', options: ['ok', 'walletReject', 'networkReject', 'queueChanged', 'uncertain', 'uncertainStuck', 'failed', 'loadFailed', 'providerUnavailable', 'invalidThreshold', 'unsupportedContractOwner', 'walletRequired', 'executionPending', 'innerFailure', 'reverted'], default: 'ok' },
  alert: { editor: null },
  run: { editor: 'boolean', default: false },
  context: { editor: null },
  onCancel: { editor: null }, onDone: { editor: null }, onApplied: { editor: null }, onCreated: { editor: null }, onConnect: { editor: null },
  $preview: { width: 1440, height: 900 },
};
const logic = fs.readFileSync(__dirname + '/stepper.logic.js', 'utf8');
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Safe transaction stepper dialog</title>
<script src="./support.js"></script>
<link rel="stylesheet" href="ds/aragon-gov-ui-kit/tokens.css">
<link rel="stylesheet" href="ds/aragon-gov-ui-kit/components/bundle.css">
<link rel="stylesheet" href="app.css">
<script src="ds/aragon-gov-ui-kit/components/lib/react-hook-form.js"></script>
<script src="ds/aragon-gov-ui-kit/components/bundle.js"></script>
</head>
<body>
<x-dc>
<helmet>
<style>
body{margin:0}
.ws-sum-host{flex:1 1 0;min-width:0}
.ws-sum-host>*{display:block;width:100%}
.sts-ack{display:flex;flex-direction:column;gap:12px}
.sts-retry{display:flex;flex-direction:column;gap:12px;padding-bottom:12px;color:var(--guk-text-surface-secondary)}
.sts-retry p{margin:0}
.sts-card{box-sizing:border-box;display:flex;padding:16px 24px;border:1px solid var(--guk-border-surface-secondary);border-radius:12px;background:var(--guk-bg-surface-primary);box-shadow:0px 1px 3px 0px #616e7c1a,0px 1px 2px -1px #616e7c1a}
</style>
</helmet>
<x-import ${K}GukModulesProvider">
<x-import ${K}Dialog.Root" open="{{isOpen}}" on-open-change="{{openChange}}" on-open-auto-focus="{{noFocus}}" container-class-name="dlg-container--static" hidden-title="{{title}}" hidden-description="{{description}}">
  <x-import ${K}Dialog.Header" title="{{title}}" description="{{description}}"></x-import>
  <x-import ${K}Dialog.Content">
    <div class="tx-dialog__body">
      <sc-if value="{{switchNetwork}}" hint-placeholder-val="{{no}}">
        <x-import ${K}AlertCard" message="Switch network" variant="info">Switch to Ethereum in your wallet.</x-import>
      </sc-if>
      <sc-if value="{{confirmWarning}}" hint-placeholder-val="{{no}}">
        <x-import ${K}AlertCard" message="Transaction not yet confirmed" variant="warning">Check the transaction in your wallet. If it is still pending, you can speed it up or cancel it. If it failed, you can send it to your wallet to try again.</x-import>
      </sc-if>
      <sc-if value="{{codeWarning}}" hint-placeholder-val="{{no}}">
        <x-import ${K}AlertCard" message="{{codeTitle}}" variant="warning">
          <div class="sts-ack">
            <span>{{codeText}}</span>
          </div>
        </x-import>
      </sc-if>
      <div class="sts-card">
        <div class="ws-sum-host"><dc-import name="WsListItemSummary" icon="{{card.icon}}" icon-variant="{{card.iconVariant}}" icon-tooltip="{{card.iconTooltip}}" title="Northstar Council Safe" identifier="{{card.identifier}}" description="{{card.description}}" tag-label="{{card.statusLabel}}" tag-variant="{{card.statusVariant}}" hint-size="100%,48px"></dc-import></div>
      </div>
      <ul class="tx-steps">
        <sc-for list="{{rows}}" as="row" hint-placeholder-count="3">
          <li class="tx-step">
            <div class="tx-step__main">
              <sc-if value="{{row.spinner}}" hint-placeholder-val="{{no}}">
                <div class="tx-step__spinner"><x-import ${K}Spinner" size="md" variant="{{row.spinnerVariant}}" is-loading="{{row.loading}}"></x-import></div>
              </sc-if>
              <sc-if value="{{row.isSuccess}}" hint-placeholder-val="{{yes}}">
                <x-import ${K}AvatarIcon" icon="CHECKMARK" size="sm" variant="success"></x-import>
              </sc-if>
              <sc-if value="{{row.isWarning}}" hint-placeholder-val="{{no}}">
                <x-import ${K}AvatarIcon" icon="WARNING" size="sm" variant="warning"></x-import>
              </sc-if>
              <sc-if value="{{row.isError}}" hint-placeholder-val="{{no}}">
                <x-import ${K}AvatarIcon" icon="CRITICAL" size="sm" variant="critical"></x-import>
              </sc-if>
              <p class="tx-step__label {{row.labelClass}}">{{row.label}}</p>
            </div>
            <sc-if value="{{row.wallet}}" hint-placeholder-val="{{no}}">
              <div class="tx-step__addon">
                <p class="tx-step__addon-label">Wallet</p>
                <x-import ${K}Icon" icon="BLOCKCHAIN_WALLET" size="md" class-name="icon-surface-default"></x-import>
              </div>
            </sc-if>
            <sc-if value="{{row.details}}" hint-placeholder-val="{{no}}">
              <x-import ${K}Link" href="{{explorerHref}}" is-external="{{yes}}">Details</x-import>
            </sc-if>
          </li>
        </sc-for>
      </ul>
    </div>
  </x-import>
  <sc-if value="{{plainFooter}}" hint-placeholder-val="{{yes}}">
  <x-import ${K}Dialog.Footer" primary-action="{{primary}}" secondary-action="{{secondary}}"></x-import>
  </sc-if>
  <sc-if value="{{codeWarning}}" hint-placeholder-val="{{no}}">
  <div class="flex flex-col rounded-b-xl px-inset-surface pt-inset-surface-flat pb-inset-surface backdrop-blur-md gradient-surface-primary-to-t"><div class="flex gap-group--12-16 flex-col md:flex-row">
    <x-import ${K}Button" size="md" variant="warning" on-click="{{primary.onClick}}" is-loading="{{primary.isLoading}}" icon-left="{{primary.iconLeft}}" disabled="{{primary.disabled}}">{{primary.label}}</x-import>
    <x-import ${K}Button" size="md" variant="tertiary" on-click="{{secondary.onClick}}" disabled="{{secondary.disabled}}">{{secondary.label}}</x-import>
  </div></div>
  </sc-if>
</x-import>
<x-import ${K}DialogAlert.Root" open="{{retryOpen}}" on-open-change="{{retryChange}}" variant="warning" size="lg" container-class-name="dlg-container--static" hidden-description="Warning that retrying an unconfirmed transaction may execute the action twice.">
  <x-import ${K}DialogAlert.Header" title="Your previous transaction may still succeed"></x-import>
  <x-import ${K}DialogAlert.Content">
    <div class="sts-retry">
      <p>Your transaction has not been confirmed yet. If it eventually succeeds, retrying now could result in two transactions.</p>
      <p>Only retry if you are sure the transaction has failed or you intentionally want to send it again.</p>
    </div>
  </x-import>
  <x-import ${K}DialogAlert.Footer" action-button="{{retryAction}}" cancel-button="{{retryBack}}"></x-import>
</x-import>
</x-import>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='${JSON.stringify(props)}'>
${logic}</script>
</body>
</html>
`;
fs.writeFileSync('/home/user/app/design/canvas/SafeTxStepperDialog.dc.html', html);
console.log('stepper written', html.length);
