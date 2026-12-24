import { GukModulesProvider, ProposalActions } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { initCapitalDistributorActionViews } from '@/actions/capitalDistributor';
import { initGaugeRegistrarActionViews } from '@/actions/gaugeRegistrar';
import { initGaugeVoterActionViews } from '@/actions/gaugeVoter';
import { initialiseCrossChainControllerPlugin } from '@/plugins/crossChainControllerPlugin';
import { initialiseLockToVotePlugin } from '@/plugins/lockToVotePlugin';
import { generateLockToVotePluginSettings } from '@/plugins/lockToVotePlugin/testUtils/generators/lockToVotePluginSettings';
import { initialiseMultisigPlugin } from '@/plugins/multisigPlugin';
import { generateMultisigPluginSettings } from '@/plugins/multisigPlugin/testUtils';
import { initialiseSppPlugin } from '@/plugins/sppPlugin';
import { generateSppPluginSettings } from '@/plugins/sppPlugin/testUtils';
import { initialiseTokenPlugin } from '@/plugins/tokenPlugin';
import {
    generateTokenPluginSettings,
    generateTokenPluginSettingsToken,
} from '@/plugins/tokenPlugin/testUtils';
import * as daoService from '@/shared/api/daoService';
import { Network, PluginInterfaceType } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import {
    FormWrapper,
    generateDao,
    generateDaoPermission,
    generateDaoPlugin,
    generateDialogContext,
    generateReactQueryResultError,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { permissionNameUtils } from '@/shared/utils/permissionNameUtils';
import type { IProposalAction } from '../../api/governanceService';
import { useProposalActionsEditor } from '../../hooks/useProposalActionsEditor';
import { generateProposalAction } from '../../testUtils';
import { CreateProposalFormProvider } from '../createProposalForm';
import { ImportedContractAbisProvider } from '../importedContractAbisProvider';
import { CreateExecuteActionsFormActions } from './createExecuteActionsFormActions';

// The whole menu of a DAO with the real plugins: every action, in order, each with a form of its own.
describe('<CreateExecuteActionsFormActions /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useAllDaoPermissionsSpy = jest.spyOn(
        daoService,
        'useAllDaoPermissions',
    );
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    // What GovKit is given to render each action.
    const actionItemSpy = jest.spyOn(ProposalActions, 'Item');

    const network = Network.ETHEREUM_SEPOLIA;
    const daoAddress = '0x1111111111111111111111111111111111111111';
    const daoId = `${network}-${daoAddress}`;

    const address = (digit: string) => `0x${digit.repeat(40)}`;
    const multisigAddress = address('2');
    const tokenVotingAddress = address('3');
    const tokenAddress = address('4');
    const lockToVoteAddress = address('5');
    const sppAddress = address('6');
    const crossChainAddress = address('7');
    const gaugeVoterAddress = address('8');
    const distributorAddress = address('9');
    const registrarAddress = address('a');

    const version = { release: '1', build: '3' };
    const plugins = [
        generateDaoPlugin({
            ...version,
            address: multisigAddress,
            interfaceType: PluginInterfaceType.MULTISIG,
            settings: generateMultisigPluginSettings(),
        }),
        generateDaoPlugin({
            ...version,
            address: tokenVotingAddress,
            interfaceType: PluginInterfaceType.TOKEN_VOTING,
            settings: generateTokenPluginSettings({
                token: generateTokenPluginSettingsToken({
                    address: tokenAddress,
                }),
            }),
        }),
        generateDaoPlugin({
            ...version,
            address: lockToVoteAddress,
            interfaceType: PluginInterfaceType.LOCK_TO_VOTE,
            settings: generateLockToVotePluginSettings(),
        }),
        generateDaoPlugin({
            ...version,
            address: sppAddress,
            interfaceType: PluginInterfaceType.SPP,
            settings: generateSppPluginSettings(),
        }),
        generateDaoPlugin({
            ...version,
            address: crossChainAddress,
            interfaceType: PluginInterfaceType.CROSS_CHAIN_CONTROLLER,
        }),
    ];

    const permission = (name: string, whereAddress: string) =>
        generateDaoPermission({
            permissionId: permissionNameUtils.getPermissionId(name),
            whoAddress: daoAddress,
            whereAddress,
        });

    const permissions = [
        permission('UPDATE_MULTISIG_SETTINGS_PERMISSION', multisigAddress),
        permission('SET_METADATA_PERMISSION', multisigAddress),
        permission('MINT_PERMISSION', tokenAddress),
        permission('UPDATE_VOTING_SETTINGS_PERMISSION', tokenVotingAddress),
        permission('SET_METADATA_PERMISSION', tokenVotingAddress),
        permission('UPDATE_SETTINGS_PERMISSION', lockToVoteAddress),
        permission('SET_METADATA_PERMISSION', lockToVoteAddress),
        permission('SET_METADATA_PERMISSION', sppAddress),
        permission('GAUGE_ADMIN', gaugeVoterAddress),
        permission('CAMPAIGN_MANAGER_PERMISSION', distributorAddress),
        permission('GAUGE_REGISTRAR_ROLE', registrarAddress),
    ];

    const pluginMetadata =
        'app.governance.actionComposer.nativeItem.MetadataPluginUpdate';
    const daoItems = [
        'app.governance.actionComposer.customItem.ADD_CONTRACT',
        'app.governance.actionComposer.customItem.CONNECT_APP',
        'app.governance.actionComposer.customItem.UPLOAD_ACTIONS',
        'app.governance.actionComposer.nativeItem.Transfer',
        'app.governance.actionComposer.nativeItem.MetadataUpdate',
    ];
    const crossChainItem =
        'app.plugins.crossChainController.crossChainControllerActions.CrossChainControllerForwardMessage';

    beforeAll(() => {
        Element.prototype.scrollIntoView = jest.fn();
        initialiseMultisigPlugin();
        initialiseTokenPlugin();
        initialiseLockToVotePlugin();
        initialiseSppPlugin();
        initialiseCrossChainControllerPlugin();
        initGaugeVoterActionViews();
        initCapitalDistributorActionViews();
        initGaugeRegistrarActionViews();
    });

    beforeEach(() => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({
                    id: daoId,
                    address: daoAddress,
                    network,
                    plugins,
                }),
            }),
        );
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        actionItemSpy.mockReturnValue(null as never);
        mockPermissions(permissions);
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useAllDaoPermissionsSpy.mockReset();
        useDialogContextSpy.mockReset();
        actionItemSpy.mockReset();
    });

    const mockPermissions = (data: daoService.IDaoPermission[]) =>
        useAllDaoPermissionsSpy.mockReturnValue({
            data,
        } as ReturnType<typeof daoService.useAllDaoPermissions>);

    const WithEditor = () => (
        <CreateExecuteActionsFormActions
            daoId={daoId}
            editor={useProposalActionsEditor({ daoId })}
        />
    );

    const renderActions = (actions: IProposalAction[] = []) =>
        render(
            <GukModulesProvider>
                <FormWrapper defaultValues={{ actions }}>
                    <CreateProposalFormProvider
                        value={{
                            prepareActions: {},
                            addPrepareAction: jest.fn(),
                        }}
                    >
                        <ImportedContractAbisProvider>
                            <WithEditor />
                        </ImportedContractAbisProvider>
                    </CreateProposalFormProvider>
                </FormWrapper>
            </GukModulesProvider>,
        );

    const renderMenu = async () => {
        renderActions();
        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.governance.actionComposer.addAction',
            }),
        );
        // The name of each item, without the function selector shown next to it and the Enter hint of the active one.
        return screen
            .getAllByRole('option')
            .map((option) =>
                option.textContent?.replace(/(0x[0-9a-f]{8})?↵?$/, ''),
            );
    };

    it('offers every action of the DAO, its plugins and its permissions, in order', async () => {
        expect(await renderMenu()).toEqual([
            ...daoItems,
            'app.plugins.multisig.multisigActions.MultisigAddMembers',
            'app.plugins.multisig.multisigActions.MultisigRemoveMembers',
            'app.plugins.multisig.multisigActions.UpdateMultiSigSettings',
            pluginMetadata,
            'app.plugins.token.tokenActions.Mint',
            'app.plugins.token.tokenActions.UpdateTokenVoteSettings',
            pluginMetadata,
            'app.plugins.lockToVote.lockToVoteActions.UpdateLockToVoteVoteSettings',
            pluginMetadata,
            // The one of the staged process.
            pluginMetadata,
            crossChainItem,
            'app.actions.gaugeVoter.composer.createGaugeActionName',
            'app.actions.gaugeVoter.composer.deactivateGaugeActionName',
            'app.actions.gaugeVoter.composer.activateGaugeActionName',
            'app.actions.gaugeVoter.composer.updateGaugeMetadataActionName',
            'app.actions.capitalDistributor.composer.createCampaignActionName',
            'app.actions.capitalDistributor.composer.pauseCampaignActionName',
            'app.actions.capitalDistributor.composer.resumeCampaignActionName',
            'app.actions.capitalDistributor.composer.endCampaignActionName',
            'app.actions.gaugeRegistrar.composer.registerActionName',
            'app.actions.gaugeRegistrar.composer.unregisterActionName',
        ]);
    });

    it.each([
        'ActivateGauge',
        'CreateCampaign',
        'CreateGauge',
        'CrossChainControllerForwardMessage',
        'DeactivateGauge',
        'EndCampaign',
        'MetadataPluginUpdate',
        'MetadataUpdate',
        'Mint',
        'MultisigAddMembers',
        'MultisigRemoveMembers',
        'PauseCampaign',
        'RegisterGauge',
        'ResumeCampaign',
        'Transfer',
        'TransferActionLocked',
        'UnregisterGauge',
        'UpdateGaugeMetadata',
        'UpdateLockToVoteVoteSettings',
        'UpdateMultiSigSettings',
        'UpdateTokenVoteSettings',
    ])('edits a %s action with its form', (type) => {
        // With no decoded function, so that only its type can give the action a form.
        renderActions([generateProposalAction({ type, inputData: null })]);

        expect(actionItemSpy.mock.lastCall![0].CustomComponent).toBeDefined();
    });

    it('shows an error when the DAO could not be loaded', () => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultError({ error: new Error('failed') }),
        );
        renderActions();

        expect(
            screen.getByText(
                'app.governance.createProposalForm.actions.loadError',
            ),
        ).toBeInTheDocument();
    });

    it('leaves an action of an unknown type without a form', () => {
        renderActions([
            generateProposalAction({ type: 'Unknown', inputData: null }),
        ]);

        expect(actionItemSpy.mock.lastCall![0].CustomComponent).toBeUndefined();
    });
});
