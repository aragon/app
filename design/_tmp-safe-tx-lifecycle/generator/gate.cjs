// Writes design/canvas/SafePermissionCheckDialog.dc.html: the eligibility check of the proposed page, as the app's PermissionCheckDialog.
const fs = require('fs');
const K = 'component-from-global-scope="GovUiKit.';
const props = {
  open: { editor: 'boolean', default: true },
  kind: { editor: 'enum', options: ['approve', 'reject', 'execute', 'create'], default: 'approve' },
  loading: { editor: 'boolean', default: false },
  onClose: { editor: null },
  $preview: { width: 1440, height: 900 },
};
const logic = `// PROPOSED (Safe transaction life cycle — proposed, #32). The app's PermissionCheckDialog (governance/dialogs/permissionCheckDialog),
// as usePermissionCheckGuard opens it for a vote: after the wallet connects and before the action's dialog. While it checks: title
// "Checking permissions", three skeleton bars, no button. Eligible: it closes and the opener goes on to its dialog. Not eligible:
// "Not eligible to vote", "You don’t meet the voting requirements.", the definition list of the Safe owner check the app already
// has for Safe bodies in proposals (safeMultisigVotePermissionCheck: "Safe ownership" / "Not an owner of this Safe") and "OK".
// The strings are the app's except the action's name in the title and description ("vote" / "voting" in the app).
// Props: open, kind (approve | reject | execute | create), loading, onClose().
const COPY = {
  approve: ['Not eligible to approve', 'You don’t meet the approval requirements.'],
  reject: ['Not eligible to reject', 'You don’t meet the rejection requirements.'],
  execute: ['Not eligible to execute', 'You don’t meet the execution requirements.'],
  create: ['Not eligible to create a transaction', 'You don’t meet the transaction creation requirements.'],
};
class Component extends DCLogic {
  close = () => { if (typeof this.props.onClose === 'function') this.props.onClose(); };
  renderVals() {
    const p = this.props;
    const loading = !!p.loading;
    const c = COPY[p.kind] || COPY.approve;
    return {
      isOpen: p.open === undefined ? true : !!p.open, loading, denied: !loading, yes: true, no: false,
      title: loading ? 'Checking permissions' : c[0], description: loading ? undefined : c[1],
      a11y: 'Checking if user has the permission to perform the action.',
      primary: loading ? undefined : { label: 'OK', onClick: this.close },
      openChange: (o) => { if (!o) this.close(); }, noFocus: (e) => e.preventDefault(),
    };
  }
}
`;
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Safe permission check dialog</title>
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
.spc-skeleton{display:flex;flex-direction:column;gap:8px}
</style>
</helmet>
<x-import ${K}GukModulesProvider">
<x-import ${K}Dialog.Root" open="{{isOpen}}" on-open-change="{{openChange}}" on-open-auto-focus="{{noFocus}}" container-class-name="dlg-container--static" hidden-title="{{title}}" hidden-description="{{a11y}}">
  <x-import ${K}Dialog.Header" title="{{title}}" description="{{description}}"></x-import>
  <x-import ${K}Dialog.Content">
    <sc-if value="{{loading}}" hint-placeholder-val="{{no}}">
      <div class="spc-skeleton">
        <x-import ${K}StateSkeletonBar" size="lg" width="40%"></x-import>
        <x-import ${K}StateSkeletonBar" size="lg" width="65%"></x-import>
        <x-import ${K}StateSkeletonBar" size="lg" width="55%"></x-import>
      </div>
    </sc-if>
    <sc-if value="{{denied}}" hint-placeholder-val="{{yes}}">
      <x-import ${K}DefinitionList.Container">
        <x-import ${K}DefinitionList.Item" term="Safe ownership" children="Not an owner of this Safe"></x-import>
      </x-import>
    </sc-if>
  </x-import>
  <x-import ${K}Dialog.Footer" primary-action="{{primary}}"></x-import>
</x-import>
</x-import>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='${JSON.stringify(props)}'>
${logic}</script>
</body>
</html>
`;
fs.writeFileSync('/home/user/app/design/canvas/SafePermissionCheckDialog.dc.html', html);
console.log('gate written', html.length);
