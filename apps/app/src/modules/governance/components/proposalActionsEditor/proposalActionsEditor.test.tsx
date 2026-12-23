import {
    GukModulesProvider,
    IconType,
    type IProposalActionInputDataParameter,
} from '@aragon/gov-ui-kit';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { useWatch } from 'react-hook-form';
import {
    encodeFunctionData,
    erc20Abi,
    type Hex,
    toFunctionSelector,
} from 'viem';
import * as wagmi from 'wagmi';
import { initPermissionManagerActionViews } from '@/actions/core/permissionManager';
import { permissionActionAbis } from '@/actions/core/permissionManager/constants/permissionActionSelectors';
import { initGaugeVoterActionViews } from '@/actions/gaugeVoter';
import { activateGaugeAbi } from '@/actions/gaugeVoter/constants/addressGaugeVoterAbi';
import { useSafeComposerAccount } from '@/actions/safe/hooks/useSafeComposerAccount';
import { SafeActionType } from '@/actions/safe/types/enum/safeActionType';
import * as financeService from '@/modules/finance/api/financeService';
import * as daoService from '@/shared/api/daoService';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import * as useTokenModule from '@/shared/hooks/useToken/useToken';
import {
    FormWrapper,
    generateDao,
    generateDaoPermission,
    generateDaoPlugin,
    generateDialogContext,
    generateReactQueryResultError,
    generateReactQueryResultLoading,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { actionViewRegistry } from '@/shared/utils/actionViewRegistry';
import { pluginRegistryUtils } from '@/shared/utils/pluginRegistryUtils';
import {
    type IProposalAction,
    ProposalActionType,
} from '../../api/governanceService';
import { smartContractService } from '../../api/smartContractService';
import { GovernanceDialogId } from '../../constants/governanceDialogId';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import type { IVerifySmartContractDialogParams } from '../../dialogs/verifySmartContractDialog';
import type { IWalletConnectActionDialogParams } from '../../dialogs/walletConnectActionDialog';
import { useDaoComposerAccount } from '../../hooks/useDaoComposerAccount';
import {
    generateAllowedAction,
    generateProposalAction,
    generateSmartContractAbi,
} from '../../testUtils';
import {
    CreateProposalFormProvider,
    type IProposalActionData,
} from '../createProposalForm';
import { ImportedContractAbisProvider } from '../importedContractAbisProvider';
import {
    type IProposalActionsEditorProps,
    ProposalActionsEditor,
} from './proposalActionsEditor';

// What the editor offers, mounts and writes to the form for each account the actions run from: a DAO, a Safe, and
// none (the actions forwarded to another chain).
describe('<ProposalActionsEditor /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useAllDaoPermissionsSpy = jest.spyOn(
        daoService,
        'useAllDaoPermissions',
    );
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const decodeSpy = jest.spyOn(
        smartContractService,
        'decodeTransactionsLight',
    );
    const useTokenSpy = jest.spyOn(useTokenModule, 'useToken');
    const useTokenInfoSpy = jest.spyOn(financeService, 'useTokenInfo');
    const useReadContractSpy = jest.spyOn(wagmi, 'useReadContract');
    const useBalanceSpy = jest.spyOn(wagmi, 'useBalance');

    const network = Network.ETHEREUM_SEPOLIA;
    const daoAddress = '0x1111111111111111111111111111111111111111';
    const daoId = `${network}-${daoAddress}`;
    const pluginAddress = '0x2222222222222222222222222222222222222222';
    const safeAddress = '0x3333333333333333333333333333333333333333';
    const receiver = '0x4444444444444444444444444444444444444444';

    const pluginId = 'proposal-actions-editor-test-plugin';
    const gatedPermissionId = '0xgated';

    const transferItem = /nativeItem.Transfer$/;
    const daoMetadataItem = /nativeItem.MetadataUpdate/;
    const openPluginItem = /Open plugin action/;
    const gatedPluginItem = /Gated plugin action/;
    const connectItem = /customItem.CONNECT_APP/;
    const uploadItem = /customItem.UPLOAD_ACTIONS/;
    const safeItem = /actions.safe.composer.addOwnerActionName/;
    const loadErrorText = 'app.governance.createProposalForm.actions.loadError';
    const loadingText = 'app.governance.createProposalForm.actions.loading';
    const moreButton = /actionComposer.moreActions/;

    const PluginActionForm = ({ chainId }: { chainId?: number }) => (
        <>
            <p>plugin action form</p>
            <p>chain {chainId}</p>
        </>
    );
    const GatedActionForm = () => <p>gated action form</p>;
    const OwnerActionForm = () => <p>owner action form</p>;

    const buildPluginItem = (
        name: string,
        type: string,
        requiredPermissionId?: string,
    ) => ({
        id: name,
        name,
        icon: IconType.SETTINGS,
        groupId: pluginAddress,
        requiredPermissionId,
        defaultValue: generateProposalAction({
            type,
            to: pluginAddress,
            inputData: { function: 'run', contract: 'Plugin', parameters: [] },
        }),
    });

    beforeAll(() => {
        Element.prototype.scrollIntoView = jest.fn();
        initPermissionManagerActionViews();
        initGaugeVoterActionViews();
        pluginRegistryUtils.registerSlotFunction({
            slotId: GovernanceSlotId.GOVERNANCE_PLUGIN_ACTIONS,
            pluginId,
            function: () => ({
                groups: [{ id: pluginAddress, name: 'Plugin', indexData: [] }],
                items: [
                    buildPluginItem('Open plugin action', 'PluginAction'),
                    buildPluginItem(
                        'Gated plugin action',
                        'GatedAction',
                        gatedPermissionId,
                    ),
                ],
                components: {
                    PluginAction: PluginActionForm,
                    GatedAction: GatedActionForm,
                },
            }),
        });
    });

    beforeEach(() => {
        const plugin = generateDaoPlugin({
            address: pluginAddress,
            interfaceType: pluginId as daoService.PluginInterfaceType,
        });
        const dao = generateDao({
            id: daoId,
            address: daoAddress,
            network,
            plugins: [plugin],
        });
        // As the actual query: no data while disabled, which is how the editor runs outside a DAO.
        useDaoSpy.mockImplementation(({ urlParams }) =>
            urlParams.id === daoId
                ? generateReactQueryResultSuccess({ data: dao })
                : (generateReactQueryResultLoading() as ReturnType<
                      typeof daoService.useDao
                  >),
        );
        mockPermissions();
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        useTokenSpy.mockReturnValue({
            data: null,
            isLoading: true,
            isError: false,
        });
        useTokenInfoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof financeService.useTokenInfo
            >,
        );
        useReadContractSpy.mockReturnValue({
            data: undefined,
        } as unknown as wagmi.UseReadContractReturnType);
        useBalanceSpy.mockReturnValue({
            data: undefined,
        } as unknown as wagmi.UseBalanceReturnType);
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useAllDaoPermissionsSpy.mockReset();
        useDialogContextSpy.mockReset();
        decodeSpy.mockReset();
        useTokenSpy.mockReset();
        useTokenInfoSpy.mockReset();
        useReadContractSpy.mockReset();
        useBalanceSpy.mockReset();
    });

    const mockPermissions = (data?: daoService.IDaoPermission[]) =>
        useAllDaoPermissionsSpy.mockReturnValue({
            data,
        } as ReturnType<typeof daoService.useAllDaoPermissions>);

    const formContext = { prepareActions: {}, addPrepareAction: jest.fn() };

    let formActions: IProposalActionData[] = [];
    const FormActionsProbe = () => {
        formActions = useWatch<Record<string, IProposalActionData[]>>({
            name: 'actions',
        });
        return null;
    };

    const wrapEditor = (editor: ReactNode, actions: unknown[] = []) => (
        <GukModulesProvider>
            <FormWrapper defaultValues={{ actions }}>
                <ImportedContractAbisProvider>
                    <CreateProposalFormProvider value={formContext}>
                        {editor}
                    </CreateProposalFormProvider>
                    <FormActionsProbe />
                </ImportedContractAbisProvider>
            </FormWrapper>
        </GukModulesProvider>
    );

    interface ITestEditorProps extends IProposalActionsEditorProps {
        daoId?: string;
        network?: Network;
    }

    // The account as the callers of the editor build it: of a DAO, or of a network only.
    const TestEditor = (props: ITestEditorProps) => {
        const { daoId, network, ...editorProps } = props;
        const { account, isError } = useDaoComposerAccount({ daoId });
        const networkAccount = network && {
            network,
            actions: { items: [], groups: [], components: {} },
        };

        return (
            <ProposalActionsEditor
                account={networkAccount ?? account}
                hasLoadError={isError}
                {...editorProps}
            />
        );
    };

    const createTestComponent = (
        props: ITestEditorProps,
        actions?: unknown[],
    ) => wrapEditor(<TestEditor {...props} />, actions);

    const renderDao = (props?: ITestEditorProps) =>
        render(createTestComponent({ daoId, ...props }));

    const renderCrossChain = (props?: ITestEditorProps) =>
        render(createTestComponent({ network, ...props }));

    // The account of the Safe as it is, with the form of the add-owner action replaced.
    const SafeEditor = () => {
        const account = useSafeComposerAccount({ network, safeAddress });
        const { actions } = account;
        const components = {
            ...actions.components,
            [SafeActionType.ADD_OWNER]: OwnerActionForm,
        };

        return (
            <ProposalActionsEditor
                account={{ ...account, actions: { ...actions, components } }}
            />
        );
    };

    const renderSafe = () => render(wrapEditor(<SafeEditor />));

    const openSearch = () =>
        userEvent.click(
            screen.getByRole('button', {
                name: 'app.governance.actionComposer.addAction',
            }),
        );

    const queryItem = (name: RegExp) => screen.queryByRole('option', { name });

    const pickItem = async (name: RegExp) => {
        await openSearch();
        await userEvent.click(screen.getByRole('option', { name }));
    };

    const importAction = async (
        container: HTMLElement,
        action: IProposalAction,
    ) => {
        decodeSpy.mockResolvedValue([action]);
        const { to, value, data } = action;
        const file = new File(
            [JSON.stringify([{ to, value, data }])],
            'actions.json',
            { type: 'application/json' },
        );
        await userEvent.upload(
            container.querySelector<HTMLInputElement>('input[type="file"]')!,
            file,
        );
        await waitFor(() => expect(formActions).toHaveLength(1));
    };

    const nativeSend = generateProposalAction({
        type: ProposalActionType.TRANSFER_NATIVE,
        to: receiver,
        data: '0x',
        value: '1000000000000000000',
        inputData: null,
    });

    // A call whose registered form is not used for an imported action: it reads the DAO of the action, and throws
    // without one, and its calldata is only prepared for its own action type.
    const gaugeAddress = '0x5555555555555555555555555555555555555555';
    const gaugeForm = /gaugeVoterActivateGaugeActionCreate.emptyCard.heading/;
    const buildActivateGaugeData = (gauge: Hex) =>
        encodeFunctionData({ abi: [activateGaugeAbi], args: [gauge] });
    const activateGauge = generateProposalAction({
        type: 'Unknown',
        to: receiver,
        data: buildActivateGaugeData(gaugeAddress),
        value: '0',
        inputData: {
            function: activateGaugeAbi.name,
            contract: 'GaugeVoter',
            parameters: [
                { name: '_gauge', type: 'address', value: gaugeAddress },
            ],
        },
    });

    const expectDecodedGaugeAction = async () => {
        expect(screen.queryByText(gaugeForm)).not.toBeInTheDocument();
        const gaugeField = screen.getByRole('textbox', { name: /^_gauge/ });
        expect(gaugeField).toHaveValue(gaugeAddress);
        expect(formActions[0].data).toEqual(activateGauge.data);

        await userEvent.clear(gaugeField);
        await userEvent.type(gaugeField, receiver);
        expect(formActions[0].data).toEqual(buildActivateGaugeData(receiver));
    };

    it.each([
        { account: 'a DAO', props: { daoId }, expectedDaoId: daoId },
        { account: 'no account', props: { network }, expectedDaoId: undefined },
    ])(
        'adds a call of a contract imported for $account',
        async ({ props, expectedDaoId }) => {
            const open = jest.fn();
            useDialogContextSpy.mockReturnValue(
                generateDialogContext({ open }),
            );
            render(createTestComponent(props));

            await pickItem(/customItem.ADD_CONTRACT/);
            const [id, { params }] = open.mock.lastCall as [
                string,
                { params: IVerifySmartContractDialogParams },
            ];
            expect(id).toEqual(GovernanceDialogId.VERIFY_SMART_CONTRACT);
            expect(params.network).toEqual(network);

            const abi = generateSmartContractAbi({
                address: receiver,
                network,
                functions: [
                    {
                        name: 'pause',
                        parameters: [],
                        stateMutability: 'payable',
                    },
                ],
            });
            act(() => params.onSubmit?.(abi));
            await pickItem(/^pause/);

            expect(formActions).toHaveLength(1);
            expect(formActions[0].to).toEqual(receiver);
            expect(formActions[0].daoId).toEqual(expectedDaoId);
        },
    );

    describe('for a DAO', () => {
        it('shows a loading text in place of the composer until the DAO is loaded', () => {
            useDaoSpy.mockReturnValue(
                generateReactQueryResultLoading() as ReturnType<
                    typeof daoService.useDao
                >,
            );
            renderDao();

            expect(screen.getByText(loadingText)).toBeInTheDocument();
            expect(screen.queryByText(loadErrorText)).not.toBeInTheDocument();
            expect(
                screen.queryByRole('button', {
                    name: 'app.governance.actionComposer.addAction',
                }),
            ).not.toBeInTheDocument();
        });

        it('shows an error in place of the loading text when the DAO could not be loaded', () => {
            useDaoSpy.mockReturnValue(
                generateReactQueryResultError({ error: new Error('failed') }),
            );
            renderDao();

            expect(screen.getByText(loadErrorText)).toBeInTheDocument();
            expect(screen.queryByText(loadingText)).not.toBeInTheDocument();
            expect(
                screen.queryByRole('button', {
                    name: 'app.governance.actionComposer.addAction',
                }),
            ).not.toBeInTheDocument();
        });

        it('does not wait for the permissions, and offers the actions needing one once they are loaded', async () => {
            const { rerender } = renderDao();
            await openSearch();
            expect(queryItem(openPluginItem)).toBeInTheDocument();
            expect(queryItem(gatedPluginItem)).not.toBeInTheDocument();

            mockPermissions([
                generateDaoPermission({
                    permissionId: gatedPermissionId,
                    whoAddress: daoAddress,
                    whereAddress: pluginAddress,
                }),
            ]);
            rerender(createTestComponent({ daoId }));
            expect(queryItem(gatedPluginItem)).toBeInTheDocument();
        });

        it('adds the action picked for the DAO, edited with the form of its plugin', async () => {
            renderDao();
            await pickItem(openPluginItem);

            expect(formActions).toEqual([
                expect.objectContaining({ to: pluginAddress, daoId }),
            ]);
            expect(screen.getByText('plugin action form')).toBeInTheDocument();
        });

        it('keeps the form of an action no longer offered, such as one of a draft', () => {
            mockPermissions([]);
            const action = generateProposalAction({
                type: 'GatedAction',
                to: pluginAddress,
            });
            render(createTestComponent({ daoId }, [{ ...action, daoId }]));

            expect(screen.getByText('gated action form')).toBeInTheDocument();
        });

        it('edits an imported action whose form prepares the calldata in its decoded view', async () => {
            const { container } = renderDao();
            await importAction(container, activateGauge);

            expect(formActions[0].daoId).toEqual(daoId);
            await expectDecodedGaugeAction();
        });

        describe('with authorized actions', () => {
            const allowedActions = [
                generateAllowedAction({
                    id: 'plugin',
                    target: pluginAddress,
                    selector: toFunctionSelector('function run()'),
                }),
                generateAllowedAction({
                    id: 'dao',
                    target: daoAddress,
                    selector: toFunctionSelector(
                        'function setMetadata(bytes _metadata)',
                    ),
                }),
                generateAllowedAction({
                    id: 'verified',
                    target: receiver,
                    selector: '0x11111111',
                    decoded: {
                        contractName: 'Vault',
                        functionName: 'harvest',
                        inputs: [],
                    },
                }),
                generateAllowedAction({
                    id: 'unverified',
                    target: safeAddress,
                    selector: '0x22222222',
                }),
            ];

            it('offers only these, each under its own contract', async () => {
                renderDao({ allowedActions });
                await openSearch();

                const offered = screen.getAllByRole('option').map((option) => ({
                    group: option.parentElement?.querySelector('p')
                        ?.textContent,
                    name: option.textContent?.replace(/0x[0-9a-f]{8}.*$/, ''),
                }));
                expect(offered).toEqual([
                    {
                        group: 'app.governance.actionComposer.unverifiedContract',
                        name: 'Open plugin action',
                    },
                    {
                        group: 'app.governance.actionComposer.nativeGroup.DAO',
                        name: 'app.governance.actionComposer.nativeItem.MetadataUpdate',
                    },
                    { group: 'Vault', name: 'harvest' },
                    {
                        group: 'app.governance.actionComposer.unverifiedContract',
                        name: 'app.governance.actionComposer.unknownFunction',
                    },
                ]);
            });

            it('hides the excluded action types', async () => {
                renderDao({
                    allowedActions,
                    excludeActionTypes: ['PluginAction'],
                });
                await openSearch();

                expect(queryItem(/harvest/)).toBeInTheDocument();
                expect(queryItem(openPluginItem)).not.toBeInTheDocument();
            });

            it('offers every action once the switch is off', async () => {
                renderDao({ allowedActions });
                await userEvent.click(screen.getByRole('switch'));
                await openSearch();

                expect(queryItem(transferItem)).toBeInTheDocument();
                expect(queryItem(openPluginItem)).toBeInTheDocument();
                expect(queryItem(/harvest/)).not.toBeInTheDocument();
            });
        });

        it('edits the actions on the chain of the account', async () => {
            renderDao();
            await pickItem(openPluginItem);

            // Not mainnet, which the actions list of the kit falls back to.
            const { id: chainId } = networkDefinitions[network];
            expect(screen.getByText(`chain ${chainId}`)).toBeInTheDocument();
        });

        it('hides the excluded action types', async () => {
            renderDao({ excludeActionTypes: ['PluginAction'] });
            await openSearch();

            expect(queryItem(transferItem)).toBeInTheDocument();
            expect(queryItem(openPluginItem)).not.toBeInTheDocument();
        });

        it.each([
            { showMoreMenu: undefined, isShown: true },
            { showMoreMenu: false, isShown: false },
        ])(
            'shows the More menu under the actions: $isShown when showMoreMenu is $showMoreMenu',
            async ({ showMoreMenu, isShown }) => {
                renderDao({ showMoreMenu });
                await pickItem(openPluginItem);

                expect(
                    screen.queryAllByRole('button', { name: moreButton }),
                ).toHaveLength(isShown ? 1 : 0);
            },
        );
    });

    it.each([
        {
            sender: 'the DAO',
            renderEditor: () => renderDao(),
            from: daoAddress,
        },
        { sender: 'the Safe', renderEditor: renderSafe, from: safeAddress },
        {
            sender: 'no sender for another chain',
            renderEditor: () => renderCrossChain(),
            from: undefined,
        },
    ])(
        'decodes an uploaded file with $sender',
        async ({ renderEditor, from }) => {
            const { container } = renderEditor();
            await importAction(container, nativeSend);

            expect(decodeSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    urlParams: { network },
                    queryParams: from != null ? { from } : undefined,
                }),
            );
        },
    );

    describe('for a Safe', () => {
        it('offers the transfer and the owner actions of the Safe, and nothing of a DAO', async () => {
            renderSafe();
            await openSearch();

            expect(queryItem(transferItem)).toBeInTheDocument();
            expect(queryItem(safeItem)).toBeInTheDocument();
            expect(queryItem(connectItem)).toBeInTheDocument();
            expect(queryItem(daoMetadataItem)).not.toBeInTheDocument();
            expect(queryItem(openPluginItem)).not.toBeInTheDocument();
        });

        it('adds the owner action picked, run by the Safe outside any DAO, edited with its own form', async () => {
            renderSafe();
            await pickItem(safeItem);

            expect(formActions).toEqual([
                expect.objectContaining({
                    type: SafeActionType.ADD_OWNER,
                    from: safeAddress,
                    to: safeAddress,
                }),
            ]);
            expect(formActions[0].daoId).toBeUndefined();
            expect(screen.getByText('owner action form')).toBeInTheDocument();
        });

        it('sends the transfer picked from the Safe', async () => {
            renderSafe();
            await pickItem(transferItem);

            expect(formActions).toEqual([
                expect.objectContaining({
                    type: ProposalActionType.TRANSFER,
                    from: safeAddress,
                }),
            ]);
            expect(formActions[0].daoId).toBeUndefined();
        });

        it('edits an imported action whose form needs a DAO in its decoded view, keeping its calldata until then', async () => {
            const { container } = renderSafe();
            await importAction(container, activateGauge);
            await expectDecodedGaugeAction();
        });

        it('sends a token transfer requested through WalletConnect from the Safe, as requested', async () => {
            const open = jest.fn();
            useDialogContextSpy.mockReturnValue(
                generateDialogContext({ open }),
            );
            renderSafe();
            await pickItem(connectItem);
            const [id, { params }] = open.mock.lastCall as [
                string,
                { params: IWalletConnectActionDialogParams },
            ];
            expect(id).toEqual(GovernanceDialogId.WALLET_CONNECT_ACTION);
            expect(params.address).toEqual(safeAddress);

            const tokenAddress = '0x6666666666666666666666666666666666666666';
            const rawAmount = '2500000';
            const data = encodeFunctionData({
                abi: erc20Abi,
                functionName: 'transfer',
                args: [receiver, BigInt(rawAmount)],
            });
            const request = generateProposalAction({
                type: ProposalActionType.TRANSFER,
                from: receiver,
                to: tokenAddress,
                value: '0',
                data,
                inputData: {
                    function: 'transfer',
                    contract: 'USDC',
                    parameters: [
                        { name: '_to', type: 'address', value: receiver },
                        { name: '_value', type: 'uint256', value: rawAmount },
                    ],
                },
            });
            act(() => params.onAddActionsClick([request]));

            expect(formActions).toEqual([
                expect.objectContaining({
                    type: ProposalActionType.TRANSFER,
                    from: safeAddress,
                    to: tokenAddress,
                    data,
                    receiver: expect.objectContaining({ address: receiver }),
                    rawAmount,
                    asset: expect.objectContaining({
                        token: expect.objectContaining({
                            address: tokenAddress,
                            network,
                        }),
                    }),
                }),
            ]);
            expect(formActions[0].daoId).toBeUndefined();
        });

        it('sends an imported transfer from the Safe', async () => {
            const { container } = renderSafe();
            await importAction(container, nativeSend);

            expect(formActions[0]).toEqual(
                expect.objectContaining({
                    type: ProposalActionType.TRANSFER,
                    from: safeAddress,
                }),
            );
        });
    });

    describe('with no account, such as for another chain', () => {
        it('offers only what needs no account', async () => {
            renderCrossChain();
            await openSearch();

            expect(queryItem(uploadItem)).toBeInTheDocument();
            expect(queryItem(transferItem)).not.toBeInTheDocument();
            expect(queryItem(daoMetadataItem)).not.toBeInTheDocument();
            expect(queryItem(openPluginItem)).not.toBeInTheDocument();
            expect(queryItem(connectItem)).not.toBeInTheDocument();
        });

        it('shows an imported transfer decoded, as nothing tells who sends it', async () => {
            const { container } = renderCrossChain();
            await importAction(container, nativeSend);

            expect(formActions[0].type).toEqual('Unknown');
            expect(formActions[0].daoId).toBeUndefined();
        });

        it('edits an imported action whose form needs a DAO in its decoded view, keeping its calldata until then', async () => {
            const { container } = renderCrossChain();
            await importAction(container, activateGauge);
            await expectDecodedGaugeAction();
        });

        it('offers no authorized transfer, as nothing tells who sends it', async () => {
            renderCrossChain({
                allowedActions: [
                    generateAllowedAction({ selector: null, target: receiver }),
                    generateAllowedAction({
                        selector: '0xa9059cbb',
                        target: receiver,
                    }),
                ],
            });
            await openSearch();

            expect(queryItem(transferItem)).not.toBeInTheDocument();
        });

        it.each(Object.values(permissionActionAbis))(
            'edits $name with its registered form, which needs no DAO',
            async (abi) => {
                const { container } = renderCrossChain();
                await importAction(
                    container,
                    generateProposalAction({
                        type: 'Unknown',
                        to: receiver,
                        data: toFunctionSelector(abi),
                        value: '0',
                        inputData: {
                            function: abi.name,
                            contract: 'DAO',
                            parameters: abi.inputs.map((input) => ({
                                ...input,
                                name: input.name ?? '',
                                value: input.type.endsWith('[]') ? [] : '',
                            })) as IProposalActionInputDataParameter[],
                        },
                    }),
                );

                expect(
                    actionViewRegistry.getViewBySelector(
                        toFunctionSelector(abi),
                    )?.isDaoIndependent,
                ).toBe(true);
                expect(
                    screen.getByText(
                        'app.actions.core.permissionManager.riskWarning',
                    ),
                ).toBeInTheDocument();
            },
        );

        it('offers the authorized calls under their contract, tied to no DAO', async () => {
            renderCrossChain({
                allowedActions: [
                    generateAllowedAction({
                        target: receiver,
                        selector: '0x11111111',
                        decoded: {
                            contractName: 'Vault',
                            functionName: 'harvest',
                            inputs: [],
                        },
                    }),
                ],
            });
            await pickItem(/harvest/);

            expect(formActions).toEqual([
                expect.objectContaining({ to: receiver }),
            ]);
            expect(formActions[0].daoId).toBeUndefined();
        });
    });
});
