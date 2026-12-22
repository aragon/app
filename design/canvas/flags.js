/*
 * The app's feature flags as the OCC environment (new.app.aragon.org) resolves them, for every prototype. The record
 * with the source and the one exception is design/canvases/prototypes.json -> flags; keep the two the same.
 *
 * The Sio flags do here what tokenPreviewUtils.ts does in the app: each sets a data attribute on the document root,
 * which selects the kit's Sio value set for colour, typography or spacing. The canvas's kit keeps all three sets under
 * the theme attribute, so there `sioColour` switches the whole of Sio on or off and the other two change nothing alone.
 */
window.AppFlags = {
    aragonProfiles: true,
    capitalFlowAutomation: false,
    debugPanel: false,
    domainMemberList: false,
    existingProposalCreationCondition: false,
    gateAdvancedGovernance: false,
    governanceDesigner: true,
    helpCenter: true,
    linkedAccount: true,
    osxUpdates: true,
    sioColour: true,
    sioSpacing: true,
    sioTypography: true,
    supportChat: true,
    supportChatDocs: true,
    telegramSubscription: true,
    useMocks: false,
    workspaces: true,
};
(() => {
    const modes = [
        ['sioColour', 'theme', 'next-v3-sio'],
        ['sioTypography', 'typography', 'next-v3-sio'],
        ['sioSpacing', 'spacing', 'simple-sio-updated'],
    ];
    for (const [flag, attribute, mode] of modes) {
        if (window.AppFlags[flag]) {
            document.documentElement.dataset[attribute] = mode;
        }
    }
})();
