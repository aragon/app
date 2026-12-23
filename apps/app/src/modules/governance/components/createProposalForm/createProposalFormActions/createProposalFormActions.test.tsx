import { GukModulesProvider, IconType } from '@aragon/gov-ui-kit';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useWatch } from 'react-hook-form';
import { toFunctionSelector } from 'viem';
import * as executeSelectorsService from '@/modules/governance/api/executeSelectorsService';
import { MultisigProposalActionType } from '@/plugins/multisigPlugin/types/enum';
import * as daoService from '@/shared/api/daoService';
import {
    type IDao,
    type IDaoPlugin,
    Network,
    type PluginInterfaceType,
} from '@/shared/api/daoService';
import * as DialogProvider from '@/shared/components/dialogProvider';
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
import { daoUtils } from '@/shared/utils/daoUtils';
import { pluginRegistryUtils } from '@/shared/utils/pluginRegistryUtils';
import { smartContractService } from '../../../api/smartContractService';
import { GovernanceSlotId } from '../../../constants/moduleSlots';
import * as usePrepareProposalActionsHook from '../../../hooks/usePrepareProposalActions';
import { useProposalActionsEditor } from '../../../hooks/useProposalActionsEditor';
import {
    generateAllowedAction,
    generateProposalAction,
} from '../../../testUtils';
import { ImportedContractAbisProvider } from '../../importedContractAbisProvider';
import type { IProposalActionData } from '../createProposalFormDefinitions';
import {
    CreateProposalFormActions,
    type ICreateProposalFormActionsProps,
} from './createProposalFormActions';

describe('<CreateProposalFormActions /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useAllDaoPermissionsSpy = jest.spyOn(
        daoService,
        'useAllDaoPermissions',
    );
    const useAllAllowedActionsSpy = jest.spyOn(
        executeSelectorsService,
        'useAllAllowedActions',
    );
    const useDialogContextSpy = jest.spyOn(DialogProvider, 'useDialogContext');
    const usePrepareProposalActionsSpy = jest.spyOn(
        usePrepareProposalActionsHook,
        'usePrepareProposalActions',
    );
    const getDaoPluginsSpy = jest.spyOn(daoUtils, 'getDaoPlugins');

    beforeEach(() => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
        useAllDaoPermissionsSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: [],
            }) as unknown as ReturnType<typeof daoService.useAllDaoPermissions>,
        );
        useAllAllowedActionsSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: [],
            }) as unknown as ReturnType<
                typeof executeSelectorsService.useAllAllowedActions
            >,
        );
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        usePrepareProposalActionsSpy.mockReturnValue({
            isPinning: false,
            hasPinErrors: false,
            prepare: jest.fn(),
        });
        getDaoPluginsSpy.mockReturnValue([generateDaoPlugin()]);
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useAllDaoPermissionsSpy.mockReset();
        useAllAllowedActionsSpy.mockReset();
        useDialogContextSpy.mockReset();
        usePrepareProposalActionsSpy.mockReset();
        getDaoPluginsSpy.mockReset();
    });

    const loadingText = 'app.governance.createProposalForm.actions.loading';

    const loadErrorText = 'app.governance.createProposalForm.actions.loadError';

    let formActions: IProposalActionData[] = [];
    const FormActionsProbe = () => {
        formActions = useWatch<Record<string, IProposalActionData[]>>({
            name: 'actions',
        });
        return null;
    };

    // The wizard step holds the actions of the form, as on the create proposal page.
    const WithEditor = (
        props: Omit<ICreateProposalFormActionsProps, 'editor'>,
    ) => {
        const editor = useProposalActionsEditor({ daoId: props.daoId });
        return <CreateProposalFormActions {...props} editor={editor} />;
    };

    const createTestComponent = (
        props?: Partial<Omit<ICreateProposalFormActionsProps, 'editor'>>,
        actions: unknown[] = [],
    ) => {
        const completeProps = {
            daoId: 'test',
            pluginAddress: '0x123',
            ...props,
        };

        return (
            <GukModulesProvider>
                <FormWrapper defaultValues={{ actions }}>
                    <ImportedContractAbisProvider>
                        <WithEditor {...completeProps} />
                        <FormActionsProbe />
                    </ImportedContractAbisProvider>
                </FormWrapper>
            </GukModulesProvider>
        );
    };

    it('shows the "Add action" zone in place of an empty state with no actions', () => {
        render(createTestComponent());
        // Heading string comes from GovKit so is not available via i18n key
        expect(screen.queryByText('No actions added')).not.toBeInTheDocument();
        expect(screen.queryByTestId('SMART_CONTRACT')).not.toBeInTheDocument();
        expect(
            screen.getByRole('button', {
                name: 'app.governance.actionComposer.addAction',
            }),
        ).toBeInTheDocument();
    });

    it('says why nothing was downloaded or simulated when preparing the actions failed, such as an IPFS upload', () => {
        usePrepareProposalActionsSpy.mockReturnValue({
            isPinning: false,
            hasPinErrors: true,
            prepare: jest.fn(),
        });
        render(createTestComponent());
        expect(
            screen.getByText(/actionComposer.prepareError/),
        ).toBeInTheDocument();
    });

    it('shows no such error while the last preparation worked', () => {
        render(createTestComponent());
        expect(
            screen.queryByText(/actionComposer.prepareError/),
        ).not.toBeInTheDocument();
    });

    it('renders a button to add an action', () => {
        render(createTestComponent());
        const actionButton = screen.getByRole('button', {
            name: 'app.governance.actionComposer.addAction',
        });
        expect(actionButton).toBeInTheDocument();
    });

    // The authorized-actions switch reads its initial state as the composer mounts, so the composer has to wait.
    it('waits for the authorized actions of a process with conditional permissions', () => {
        getDaoPluginsSpy.mockReturnValue([
            generateDaoPlugin({ conditionAddress: '0xcondition' }),
        ]);
        useAllAllowedActionsSpy.mockReturnValue({
            data: undefined,
        } as ReturnType<typeof executeSelectorsService.useAllAllowedActions>);
        const { rerender } = render(createTestComponent());
        expect(screen.getByText(loadingText)).toBeInTheDocument();
        expect(screen.queryByRole('switch')).not.toBeInTheDocument();

        useAllAllowedActionsSpy.mockReturnValue({
            data: [],
        } as unknown as ReturnType<
            typeof executeSelectorsService.useAllAllowedActions
        >);
        rerender(createTestComponent());
        expect(screen.queryByText(loadingText)).not.toBeInTheDocument();
        expect(screen.getByRole('switch')).toBeChecked();
    });

    // The actions the process is restricted to are unknown, so none can be offered.
    it('shows an error in place of the composer when the authorized actions could not be loaded', () => {
        getDaoPluginsSpy.mockReturnValue([
            generateDaoPlugin({ conditionAddress: '0xcondition' }),
        ]);
        useAllAllowedActionsSpy.mockReturnValue({
            data: undefined,
            error: new Error('failed'),
        } as unknown as ReturnType<
            typeof executeSelectorsService.useAllAllowedActions
        >);
        render(createTestComponent());

        expect(screen.getByText(loadErrorText)).toBeInTheDocument();
        expect(screen.queryByText(loadingText)).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', {
                name: 'app.governance.actionComposer.addAction',
            }),
        ).not.toBeInTheDocument();
    });

    it('leaves the More menu to the footer of the wizard', () => {
        render(createTestComponent({}, [generateProposalAction()]));
        expect(
            screen.queryByRole('button', {
                name: /actionComposer.moreActions/,
            }),
        ).not.toBeInTheDocument();
    });

    // The process sits on the parent DAO and its proposals run on a linked account: the actions offered are the ones of
    // the linked account, while the forms editing them come from the plugins of the parent DAO, linked ones included.
    describe('for the process of a linked account', () => {
        const network = Network.ETHEREUM_SEPOLIA;
        const parentAddress = '0x1111111111111111111111111111111111111111';
        const linkedAddress = '0x2222222222222222222222222222222222222222';
        const parentPluginAddress =
            '0x3333333333333333333333333333333333333333';
        const linkedPluginAddress =
            '0x4444444444444444444444444444444444444444';
        const parentId = `${network}-${parentAddress}`;
        const linkedId = `${network}-${linkedAddress}`;

        const pluginId = 'linked-account-test-plugin';
        const permissionId = '0xgated';
        const actionType = MultisigProposalActionType.MULTISIG_ADD_MEMBERS;

        const parentPlugin = generateDaoPlugin({
            address: parentPluginAddress,
            daoAddress: parentAddress,
            interfaceType: pluginId as PluginInterfaceType,
        });
        const linkedPlugin = generateDaoPlugin({
            address: linkedPluginAddress,
            daoAddress: linkedAddress,
            interfaceType: pluginId as PluginInterfaceType,
        });
        const parentDao = generateDao({
            id: parentId,
            address: parentAddress,
            network,
            plugins: [parentPlugin, linkedPlugin],
        });
        const linkedDao = generateDao({
            id: linkedId,
            address: linkedAddress,
            network,
            plugins: [linkedPlugin],
        });

        const mockDaos = (daos: Record<string, IDao>) =>
            useDaoSpy.mockImplementation(({ urlParams }) =>
                daos[urlParams.id] != null
                    ? generateReactQueryResultSuccess({
                          data: daos[urlParams.id],
                      })
                    : (generateReactQueryResultLoading() as ReturnType<
                          typeof daoService.useDao
                      >),
            );

        beforeAll(() => {
            Element.prototype.scrollIntoView = jest.fn();
            pluginRegistryUtils.registerSlotFunction({
                slotId: GovernanceSlotId.GOVERNANCE_PLUGIN_ACTIONS,
                pluginId,
                function: ({ plugin }: { plugin: IDaoPlugin }) => ({
                    groups: [
                        { id: plugin.address, name: 'Plugin', indexData: [] },
                    ],
                    items: [
                        {
                            id: plugin.address,
                            name: `Action on ${plugin.address}`,
                            icon: IconType.SETTINGS,
                            groupId: plugin.address,
                            requiredPermissionId: permissionId,
                            defaultValue: generateProposalAction({
                                type: actionType,
                                to: plugin.address,
                                inputData: {
                                    function: 'addAddresses',
                                    contract: 'Multisig',
                                    parameters: [],
                                },
                            }),
                        },
                    ],
                    components: {
                        [actionType]: () => <p>plugin form</p>,
                        [`Only-${plugin.address}`]: () => (
                            <p>form of {plugin.address}</p>
                        ),
                    },
                }),
            });
        });

        beforeEach(() => {
            mockDaos({ [parentId]: parentDao, [linkedId]: linkedDao });
            getDaoPluginsSpy.mockReturnValue([linkedPlugin]);
            // As the actual query, disabled for a process with no conditional permissions.
            useAllAllowedActionsSpy.mockReturnValue({
                data: undefined,
            } as ReturnType<
                typeof executeSelectorsService.useAllAllowedActions
            >);
            // Each account holds the permission on its own plugin.
            useAllDaoPermissionsSpy.mockImplementation(
                ({ urlParams: { daoAddress } }) =>
                    ({
                        data: [
                            generateDaoPermission({
                                permissionId,
                                whoAddress: daoAddress,
                                whereAddress:
                                    daoAddress === linkedAddress
                                        ? linkedPluginAddress
                                        : parentPluginAddress,
                            }),
                        ],
                    }) as ReturnType<typeof daoService.useAllDaoPermissions>,
            );
        });

        const renderLinked = () =>
            render(
                createTestComponent({
                    daoId: parentId,
                    pluginAddress: linkedPluginAddress,
                }),
            );

        const openSearch = () =>
            userEvent.click(
                screen.getByRole('button', {
                    name: 'app.governance.actionComposer.addAction',
                }),
            );

        it('offers the actions of the linked account only', async () => {
            renderLinked();
            await openSearch();

            expect(
                screen.getByRole('option', {
                    name: new RegExp(linkedPluginAddress),
                }),
            ).toBeInTheDocument();
            expect(
                screen.queryByRole('option', {
                    name: new RegExp(parentPluginAddress),
                }),
            ).not.toBeInTheDocument();
        });

        it('adds the action picked for the linked account, edited with the form of its plugin', async () => {
            renderLinked();
            await openSearch();
            await userEvent.click(
                screen.getByRole('option', {
                    name: new RegExp(linkedPluginAddress),
                }),
            );

            expect(formActions).toEqual([
                expect.objectContaining({
                    to: linkedPluginAddress,
                    daoId: linkedId,
                }),
            ]);
            expect(screen.getByText('plugin form')).toBeInTheDocument();
        });

        // The parent DAO holds both plugins and the linked account only its own, so the type kept tells which of the two
        // the imported action was read for.
        it.each([
            { owner: 'linked account', to: linkedPluginAddress, isKnown: true },
            { owner: 'parent DAO', to: parentPluginAddress, isKnown: false },
        ])(
            'reads an imported action on a plugin of the $owner for the linked account',
            async ({ to, isKnown }) => {
                const action = generateProposalAction({ type: actionType, to });
                const decodeSpy = jest
                    .spyOn(smartContractService, 'decodeTransactionsLight')
                    .mockResolvedValue([action]);
                const { container } = renderLinked();
                const exported = [
                    { to, value: action.value, data: action.data },
                ];
                await userEvent.upload(
                    container.querySelector<HTMLInputElement>(
                        'input[type="file"]',
                    )!,
                    new File([JSON.stringify(exported)], 'actions.json', {
                        type: 'application/json',
                    }),
                );
                await waitFor(() => expect(formActions).toHaveLength(1));
                decodeSpy.mockRestore();

                expect(formActions[0]).toEqual(
                    expect.objectContaining({
                        type: isKnown ? actionType : 'Unknown',
                        daoId: linkedId,
                    }),
                );
            },
        );

        it.each([
            { owner: 'linked account', address: linkedPluginAddress },
            { owner: 'parent DAO', address: parentPluginAddress },
        ])('has the forms of the plugins of the $owner', ({ address }) => {
            const action = generateProposalAction({
                type: `Only-${address}`,
                to: address,
            });
            render(
                createTestComponent(
                    { daoId: parentId, pluginAddress: linkedPluginAddress },
                    [{ ...action, daoId: linkedId }],
                ),
            );

            expect(screen.getByText(`form of ${address}`)).toBeInTheDocument();
        });

        it('offers the authorized actions of the process, on the linked account', async () => {
            getDaoPluginsSpy.mockReturnValue([
                { ...linkedPlugin, conditionAddress: '0xcondition' },
            ]);
            useAllAllowedActionsSpy.mockReturnValue({
                data: [
                    generateAllowedAction({
                        target: linkedPluginAddress,
                        selector: toFunctionSelector('function addAddresses()'),
                    }),
                ],
            } as ReturnType<
                typeof executeSelectorsService.useAllAllowedActions
            >);
            renderLinked();
            await openSearch();

            expect(useAllAllowedActionsSpy).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    urlParams: { network, pluginAddress: linkedPluginAddress },
                }),
                { enabled: true },
            );
            expect(screen.getAllByRole('option')).toHaveLength(1);
            await userEvent.click(screen.getByRole('option'));
            expect(formActions[0].daoId).toEqual(linkedId);
            expect(screen.getByText('plugin form')).toBeInTheDocument();
        });

        it('shows an error when the linked account could not be loaded', () => {
            useDaoSpy.mockImplementation(({ urlParams }) =>
                urlParams.id === parentId
                    ? generateReactQueryResultSuccess({ data: parentDao })
                    : generateReactQueryResultError({
                          error: new Error('failed'),
                      }),
            );
            renderLinked();

            expect(screen.getByText(loadErrorText)).toBeInTheDocument();
            expect(screen.queryByText(loadingText)).not.toBeInTheDocument();
        });

        it('waits for the linked account to load', () => {
            mockDaos({ [parentId]: parentDao });
            renderLinked();

            expect(screen.getByText(loadingText)).toBeInTheDocument();
            expect(
                screen.queryByRole('button', {
                    name: 'app.governance.actionComposer.addAction',
                }),
            ).not.toBeInTheDocument();
        });
    });
});
