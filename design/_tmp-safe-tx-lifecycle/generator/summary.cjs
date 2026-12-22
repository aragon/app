// Writes design/canvas/WsListItemSummary.dc.html: the row summary of the workspace lists, as the app's WorkspaceListItemSummary.
const fs = require('fs');
const K = 'component-from-global-scope="GovUiKit.';
const props = {
  icon: { editor: 'text', default: 'BLOCKCHAIN_SMARTCONTRACT' },
  iconVariant: { editor: 'text', default: 'neutral' },
  title: { editor: 'text', default: 'Northstar Council Safe' },
  tooltip: { editor: 'text', default: '' },
  identifier: { editor: 'text', default: 'NCS-12' },
  description: { editor: 'text', default: 'December 16, 2026 at 18:17' },
  tagLabel: { editor: 'text', default: 'Active' },
  tagVariant: { editor: 'text', default: 'info' },
  $preview: { width: 640, height: 80 },
};
const logic = `// PROPOSED page only for now (the "app today" frames keep their own copy). The app's WorkspaceListItemSummary
// (workspace/components/workspaceListItemSummary): an avatar, a title with its identifier, a description line and a tag at the end.
// One part for the two places that show a Safe transaction's summary: the Transactions row header (SafeTxLifecycle) and the card of
// the stepper dialog (SafeTxStepperDialog), as the app's publish dialog renders the proposal list's own item.
// Props: icon, iconVariant, title, tooltip (shown on the title; none when empty), identifier, description, tagLabel, tagVariant;
// identifier, description and tag are left out when empty.
class Component extends DCLogic {
  renderVals() {
    const p = this.props;
    return {
      icon: p.icon || 'BLOCKCHAIN_SMARTCONTRACT', iconVariant: p.iconVariant || 'neutral', title: p.title || '', tooltip: p.tooltip || '',
      iconTooltip: p.iconTooltip || '', hasIconTip: !!p.iconTooltip, noIconTip: !p.iconTooltip,
      hasTooltip: !!p.tooltip, noTooltip: !p.tooltip, identifier: p.identifier || '', hasIdentifier: !!p.identifier,
      description: p.description || '', hasDescription: !!p.description, tagLabel: p.tagLabel || '', tagVariant: p.tagVariant || 'neutral', hasTag: !!p.tagLabel,
      yes: true, no: false, mdSize: { md: 'md' },
    };
  }
}
`;
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Workspace list item summary</title>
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
</style>
</helmet>
<x-import ${K}GukModulesProvider">
<div class="ws-summary"><span class="ws-summary__avatar"><sc-if value="{{noIconTip}}" hint-placeholder-val="{{yes}}"><x-import ${K}AvatarIcon" icon="{{icon}}" variant="{{iconVariant}}" responsive-size="{{mdSize}}"></x-import></sc-if><sc-if value="{{hasIconTip}}" hint-placeholder-val="{{no}}"><x-import ${K}Tooltip" content="{{iconTooltip}}"><x-import ${K}AvatarIcon" icon="{{icon}}" variant="{{iconVariant}}" responsive-size="{{mdSize}}"></x-import></x-import></sc-if></span><div class="ws-summary__text"><div class="ws-summary__title"><sc-if value="{{hasTooltip}}" hint-placeholder-val="{{no}}"><span class="ws-tip"><x-import ${K}AddressOutput" address="{{tooltip}}" has-interactive-ancestor="{{yes}}"></x-import></span></sc-if><sc-if value="{{noTooltip}}" hint-placeholder-val="{{yes}}"><span>{{title}}</span></sc-if><sc-if value="{{hasIdentifier}}" hint-placeholder-val="{{yes}}"><span class="ws-summary__identifier">{{identifier}}</span></sc-if></div><sc-if value="{{hasDescription}}" hint-placeholder-val="{{yes}}"><p class="ws-summary__description">{{description}}</p></sc-if></div><sc-if value="{{hasTag}}" hint-placeholder-val="{{yes}}"><span class="ws-summary__tag"><span aria-hidden="true">&#8203;</span><x-import ${K}Tag" label="{{tagLabel}}" variant="{{tagVariant}}" class-name="shrink-0"></x-import></span></sc-if></div>
</x-import>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='${JSON.stringify(props)}'>
${logic}</script>
</body>
</html>
`;
fs.writeFileSync('/home/user/app/design/canvas/WsListItemSummary.dc.html', html);
console.log('summary written', html.length);
