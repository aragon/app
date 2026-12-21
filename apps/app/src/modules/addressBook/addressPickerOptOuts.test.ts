import {
    listSourceFiles,
    readSource,
    sourceRoot,
    stripComments,
} from '@/shared/testUtils/sourceScanTestUtils';

/**
 * Address fields with no address picker (`hidePicker`): fields that are certainly not for an account or a DAO, such as
 * a contract, a plugin or a condition, plus the debug panel and the field that names a new address. Every other
 * address field offers the recent and saved addresses. Paths are relative to `apps/app/src`.
 */
const pickerOptOuts = [
    'actions/core/permissionManager/components/permissionAddressInput.tsx',
    'actions/gaugeRegistrar/components/gaugeRegistrarRegisterGaugeActionCreate/gaugeRegistrarRegisterGaugeActionCreateForm.tsx',
    'actions/gaugeVoter/components/gaugeVoterCreateGaugeActionCreate/gaugeVoterCreateGaugeActionCreateForm.tsx',
    'modules/application/components/debugPanel/debugPanelControl/addressInputControl/addressInputControl.tsx',
    'modules/capitalFlow/components/routerAddressInput/routerAddressInput.tsx',
    'modules/capitalFlow/dialogs/setupStrategyDialog/setupStrategyDialogDistributionGauge/setupStrategyDialogDistributionGauge.tsx',
    'modules/createDao/components/createProcessForm/createProcessFormProposalCreation/existingConditionCard.tsx',
    'modules/governance/dialogs/verifySmartContractDialog/verifySmartContractDialog.tsx',
    'modules/workspace/dialogs/workspaceAliasDialog/workspaceAliasDialog.tsx',
    'plugins/lockToVotePlugin/components/lockToVoteSetupMembership/lockToVoteSetupMembership.tsx',
    'plugins/tokenPlugin/components/tokenSetupMembership/components/tokenSetupMembershipImportToken/tokenSetupMembershipImportToken.tsx',
];

const hidesPicker = /\bhidePicker\b/;

describe('address picker opt-outs', () => {
    it('hides the address picker only in the listed fields', () => {
        const optOuts = listSourceFiles(sourceRoot).filter(
            (file) =>
                !file.includes('.test.') &&
                hidesPicker.test(stripComments(readSource(file))),
        );

        expect(optOuts.sort()).toEqual([...pickerOptOuts].sort());
    });
});
