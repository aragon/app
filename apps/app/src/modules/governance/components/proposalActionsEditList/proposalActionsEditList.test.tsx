import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, type UseFormReturn, useForm } from 'react-hook-form';
import { encodeFunctionData, type Hex, parseUnits, zeroAddress } from 'viem';
import * as wagmi from 'wagmi';
import { initGaugeVoterActionViews } from '@/actions/gaugeVoter';
import { activateGaugeAbi } from '@/actions/gaugeVoter/constants/addressGaugeVoterAbi';
import type { IGaugeVoterSelectGaugeDialogParams } from '@/actions/gaugeVoter/dialogs/gaugeVoterSelectGaugeDialog';
import { GaugeVoterActionType } from '@/actions/gaugeVoter/types/enum/gaugeVoterActionType';
import * as financeService from '@/modules/finance/api/financeService';
import { ProposalActionType } from '@/modules/governance/api/governanceService';
import { smartContractService } from '@/modules/governance/api/smartContractService';
import {
    expectTransferRule,
    generateProposalAction,
    type IExpectedTransfer,
} from '@/modules/governance/testUtils';
import { proposalActionsImportExportUtils } from '@/modules/governance/utils/proposalActionsImportExportUtils';
import { safeProtocolKitUtils } from '@/modules/safe/utils/safeProtocolKitUtils';
import type { IGauge } from '@/plugins/gaugeVoterPlugin/api/gaugeVoterService';
import * as daoService from '@/shared/api/daoService';
import * as DialogProvider from '@/shared/components/dialogProvider';
import * as useTokenModule from '@/shared/hooks/useToken/useToken';
import {
    generateDao,
    generateDaoPlugin,
    generateDialogContext,
    generateReactQueryResultLoading,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { pluginRegistryUtils } from '@/shared/utils/pluginRegistryUtils';
import type {
    PrepareProposalActionFunction,
    PrepareProposalActionMap,
} from '../../dialogs/publishProposalDialog';
import { publishProposalDialogUtils } from '../../dialogs/publishProposalDialog/publishProposalDialogUtils';
import { useProposalActionsField } from '../../hooks/useProposalActionsField';
import { proposalActionPreparationUtils } from '../../utils/proposalActionPreparationUtils';
import {
    ActionItemId,
    actionComposerUtils,
    type IActionComposerAccount,
} from '../actionComposer';
import {
    CreateProposalFormProvider,
    type IProposalActionData,
} from '../createProposalForm';
import { ProposalActionsEditList } from './proposalActionsEditList';

// The actions list with its real transfer views, driven the way the composer drives it: transfers are added, filled,
// reordered and removed, and every action must keep the rule of `expectTransferRule` all along.
describe('<ProposalActionsEditList /> component, with transfers', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useTokenSpy = jest.spyOn(useTokenModule, 'useToken');
    const useTokenInfoSpy = jest.spyOn(financeService, 'useTokenInfo');
    const useReadContractSpy = jest.spyOn(wagmi, 'useReadContract');
    const useBalanceSpy = jest.spyOn(wagmi, 'useBalance');
    const useDialogContextSpy = jest.spyOn(DialogProvider, 'useDialogContext');
    const trackSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');

    const receiver = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
    const otherReceiver = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
    const tokenAddress = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238';

    const nativeAsset = {
        token: {
            address: zeroAddress,
            network: daoService.Network.ETHEREUM_MAINNET,
            symbol: 'ETH',
            name: 'Ether',
            logo: '',
            decimals: 18,
            priceUsd: '0',
            totalSupply: null,
        },
        amount: undefined,
    };

    const erc20Asset = {
        token: {
            address: tokenAddress,
            network: daoService.Network.ETHEREUM_MAINNET,
            symbol: 'USDC',
            name: 'USDC',
            logo: '',
            decimals: 6,
            priceUsd: '0',
            totalSupply: null,
        },
        amount: '10000',
    };

    // Picking a view scrolls the action into view, which jsdom does not implement.
    beforeAll(() => {
        Element.prototype.scrollIntoView = jest.fn();
    });

    beforeEach(() => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({ id: 'dao-test' }),
            }),
        );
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
            data: BigInt(0),
        } as unknown as wagmi.UseReadContractReturnType);
        useBalanceSpy.mockReturnValue({
            data: undefined,
        } as unknown as wagmi.UseBalanceReturnType);
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        trackSpy.mockImplementation(() => undefined);
    });

    afterEach(() => {
        isSafe = false;
        useDaoSpy.mockReset();
        useTokenSpy.mockReset();
        useTokenInfoSpy.mockReset();
        useReadContractSpy.mockReset();
        useBalanceSpy.mockReset();
        useDialogContextSpy.mockReset();
        trackSpy.mockReset();
    });

    // Who sends the transfers: a DAO, or a Safe outside DAO context (its address in `from`, the network of the account).
    const safeAddress = '0x3333333333333333333333333333333333333333';
    const account = {
        network: daoService.Network.ETHEREUM_MAINNET,
        actions: { items: [], groups: [], components: {} },
    };
    let isSafe = false;

    let form: UseFormReturn<{ actions: IProposalActionData[] }>;
    let list: ReturnType<typeof useProposalActionsField>;

    const ActionsList = () => {
        list = useProposalActionsField();

        return (
            <ProposalActionsEditList
                account={account}
                actionsMerged={list.actionsMerged}
                getArrayControls={list.getArrayControls}
            />
        );
    };

    const FormHost = () => {
        form = useForm<{ actions: IProposalActionData[] }>({
            defaultValues: { actions: [] },
        });

        return (
            <GukModulesProvider>
                <FormProvider {...form}>
                    <ActionsList />
                </FormProvider>
            </GukModulesProvider>
        );
    };

    // The action the composer's transfer item adds: no asset, until one is picked.
    const newTransfer = () =>
        ({
            type: ProposalActionType.TRANSFER,
            from: isSafe ? safeAddress : '',
            to: zeroAddress,
            data: '0x',
            value: '0',
            inputData: { function: 'transfer', contract: '', parameters: [] },
            daoId: isSafe ? undefined : 'dao-test',
            meta: undefined,
        }) as unknown as IProposalActionData;

    // Adds a transfer with the native currency picked, as the user does before filling it.
    const addTransfer = () =>
        act(() =>
            list.handleAddAction([
                {
                    ...newTransfer(),
                    asset: nativeAsset,
                } as unknown as IProposalActionData,
            ]),
        );

    // Sets the form values directly, to check the encoding rule, not the inputs of the UI.
    const fill = (
        index: number,
        values: { receiver: string; amount: string; asset?: unknown },
    ) =>
        act(() => {
            const prefix = `actions.[${index.toString()}]`;
            if (values.asset != null) {
                form.setValue(
                    `${prefix}.asset` as 'actions.0',
                    values.asset as IProposalActionData,
                );
            }
            form.setValue(
                `${prefix}.receiver` as 'actions.0',
                {
                    address: values.receiver,
                } as unknown as IProposalActionData,
            );
            form.setValue(
                `${prefix}.amount` as 'actions.0',
                values.amount as unknown as IProposalActionData,
            );
        });

    // What the actions commit to: the form holds what the user picked, the calls are built when committed.
    const committedCalls = () =>
        proposalActionPreparationUtils.prepareActions({
            actions: form.getValues('actions'),
        });

    const expectActions = async (expected: IExpectedTransfer[]) => {
        const calls = await committedCalls();
        expect(calls).toHaveLength(expected.length);
        calls.forEach((call, index) =>
            expectTransferRule(call, expected[index]),
        );

        // The file of actions says the same.
        const exported =
            proposalActionsImportExportUtils.exportActionsToJSON(calls);
        exported.forEach((action, index) =>
            expectTransferRule(action, expected[index]),
        );
    };

    const native = (to: string, amount: string): IExpectedTransfer => ({
        receiver: to,
        amount: parseUnits(amount, 18),
    });
    const erc20 = (to: string, amount: string): IExpectedTransfer => ({
        receiver: to,
        amount: parseUnits(amount, 6),
        token: tokenAddress,
    });

    it('keeps two identical native transfers native (0 ETH to the same receiver)', async () => {
        render(<FormHost />);

        addTransfer();
        fill(0, { receiver, amount: '0' });
        addTransfer();
        fill(1, { receiver, amount: '0' });

        await expectActions([native(receiver, '0'), native(receiver, '0')]);
    });

    it('keeps each transfer of a mixed list right through adding, reordering and removing', async () => {
        render(<FormHost />);

        addTransfer();
        fill(0, { receiver, amount: '1' });
        addTransfer();
        fill(1, { receiver: otherReceiver, amount: '2', asset: erc20Asset });
        addTransfer();
        fill(2, { receiver, amount: '3' });
        await expectActions([
            native(receiver, '1'),
            erc20(otherReceiver, '2'),
            native(receiver, '3'),
        ]);

        act(() => list.getArrayControls(1).moveUp?.onClick(1));
        await expectActions([
            erc20(otherReceiver, '2'),
            native(receiver, '1'),
            native(receiver, '3'),
        ]);

        act(() => list.getArrayControls(2).moveUp?.onClick(2));
        await expectActions([
            erc20(otherReceiver, '2'),
            native(receiver, '3'),
            native(receiver, '1'),
        ]);

        act(() => list.getArrayControls(0).remove?.onClick(0));
        await expectActions([native(receiver, '3'), native(receiver, '1')]);

        addTransfer();
        fill(2, { receiver: otherReceiver, amount: '4' });
        await expectActions([
            native(receiver, '3'),
            native(receiver, '1'),
            native(otherReceiver, '4'),
        ]);
    });

    // The list shows the call each transfer commits to: the same `buildTransfer`, never a value kept in the form.
    it.each([
        ['native', undefined],
        ['ERC-20', erc20Asset],
    ])(
        'shows in the raw view of a %s transfer the call it commits to',
        async (_, asset) => {
            const user = userEvent.setup();
            render(<FormHost />);
            addTransfer();
            fill(0, { receiver, amount: '1', asset });

            await user.click(
                screen.getByRole('button', { name: 'View action as' }),
            );
            await user.click(screen.getByRole('menuitem', { name: 'Raw' }));

            const [call] = await committedCalls();
            expect(
                screen.getByRole('textbox', { name: /data/ }),
            ).toHaveDisplayValue(call.data);
            expect(
                screen.getByRole('textbox', { name: /value/ }),
            ).toHaveDisplayValue(String(call.value));
        },
    );

    it('titles a transfer with no token picked yet "Transfer", not a call to an unknown contract', () => {
        render(<FormHost />);
        act(() => list.handleAddAction([newTransfer()]));

        expect(screen.getByText('Transfer')).toBeInTheDocument();
        expect(
            screen.queryByText('Unverified contract'),
        ).not.toBeInTheDocument();
    });

    it('shows an ERC-20 transfer that cannot be built yet as a transfer of its token', () => {
        render(<FormHost />);
        addTransfer();
        fill(0, { receiver: '', amount: '', asset: erc20Asset });

        expect(
            screen.queryByText('Unverified contract'),
        ).not.toBeInTheDocument();
        expect(screen.getByText('transfer')).toBeInTheDocument();
        // The header names the token's contract, not an empty address.
        expect(screen.getByRole('link')).toHaveAttribute(
            'href',
            expect.stringContaining(tokenAddress),
        );
    });

    it('shows no call for a transfer that cannot be built yet, rather than an old one', async () => {
        const user = userEvent.setup();
        render(<FormHost />);
        addTransfer();
        fill(0, { receiver, amount: '1', asset: erc20Asset });
        fill(0, { receiver: 'not-an-address', amount: '1' });

        await user.click(
            screen.getByRole('button', { name: 'View action as' }),
        );
        await user.click(screen.getByRole('menuitem', { name: 'Raw' }));

        expect(
            screen.getByRole('textbox', { name: /data/ }),
        ).toHaveDisplayValue('');
        expect(
            screen.getByRole('textbox', { name: /value/ }),
        ).toHaveDisplayValue('');
    });

    // The two flows, from the list to what the wallet is asked to sign, and back from the file of actions.
    describe.each([
        ['a proposal of a DAO', false],
        ['a Safe transaction', true],
    ])('for %s', (_, safe) => {
        const getSlotFunctionSpy = jest.spyOn(
            pluginRegistryUtils,
            'getSlotFunction',
        );
        const decodeSpy = jest.spyOn(
            smartContractService,
            'decodeTransactionsLight',
        );

        beforeEach(() => {
            isSafe = safe;
            if (safe) {
                useDaoSpy.mockReturnValue(
                    generateReactQueryResultLoading() as ReturnType<
                        typeof daoService.useDao
                    >,
                );
            }
        });

        afterEach(() => {
            getSlotFunctionSpy.mockReset();
            decodeSpy.mockReset();
        });

        const expected = [
            native(receiver, '1'),
            erc20(otherReceiver, '2'),
            native(receiver, '1'),
        ];

        const buildList = () => {
            render(<FormHost />);
            addTransfer();
            fill(0, { receiver, amount: '1' });
            addTransfer();
            fill(1, {
                receiver: otherReceiver,
                amount: '2',
                asset: erc20Asset,
            });
            addTransfer();
            fill(2, { receiver, amount: '1' });
        };

        // The calls the flow submits: the proposal's actions handed to the plugin, or the calls of the Safe
        // transaction handed to the Safe protocol kit.
        const submittedCalls = async () => {
            const prepared = await committedCalls();

            if (safe) {
                const protocolKit = {
                    createTransaction: jest
                        .fn()
                        .mockResolvedValue({ data: {} }),
                    getTransactionHash: jest.fn().mockResolvedValue('0x01'),
                };
                await safeProtocolKitUtils.buildTransaction({
                    protocolKit: protocolKit as never,
                    calls: prepared,
                    nonce: 0,
                    threshold: 1,
                });
                const [{ transactions }] = protocolKit.createTransaction.mock
                    .calls[0] as [
                    {
                        transactions: {
                            to: string;
                            value: string;
                            data: string;
                        }[];
                    },
                ];
                return transactions;
            }

            const buildData = jest.fn(() => '0x');
            getSlotFunctionSpy.mockReturnValue(buildData);
            publishProposalDialogUtils.buildTransaction({
                proposal: { actions: prepared } as never,
                metadataCid: 'cid',
                plugin: generateDaoPlugin(),
            });
            const [{ actions }] = buildData.mock.calls[0] as unknown as [
                { actions: { to: string; value: bigint; data: string }[] },
            ];
            return actions;
        };

        it('exports and submits each native and ERC-20 transfer by the rule', async () => {
            buildList();
            await expectActions(expected);

            const calls = await submittedCalls();
            expect(calls).toHaveLength(expected.length);
            calls.forEach((call, index) =>
                expectTransferRule(call, expected[index]),
            );
        });

        it('gets the same actions back when the exported file is imported', async () => {
            buildList();
            const exported =
                proposalActionsImportExportUtils.exportActionsToJSON(
                    await committedCalls(),
                );

            // The backend names each call of the file: a native transfer, or an ERC-20 `transfer` with its parameters.
            decodeSpy.mockImplementation(
                ({ body }) =>
                    Promise.resolve(
                        body.map((call) =>
                            call.data === '0x'
                                ? {
                                      ...call,
                                      type: ProposalActionType.TRANSFER_NATIVE,
                                      inputData: null,
                                  }
                                : {
                                      ...call,
                                      type: ProposalActionType.TRANSFER,
                                      inputData: {
                                          function: 'transfer',
                                          contract: 'USDC',
                                          parameters: [
                                              {
                                                  name: '_to',
                                                  type: 'address',
                                                  value: otherReceiver,
                                              },
                                              {
                                                  name: '_value',
                                                  type: 'uint256',
                                                  value: parseUnits(
                                                      '2',
                                                      6,
                                                  ).toString(),
                                              },
                                          ],
                                      },
                                  },
                        ),
                    ) as never,
            );
            useTokenSpy.mockReturnValue({
                data: {
                    name: 'USDC',
                    symbol: 'USDC',
                    decimals: 6,
                    totalSupply: '0',
                },
                isLoading: false,
                isError: false,
            } as never);
            const parsed =
                proposalActionsImportExportUtils.validateAndParseActions(
                    JSON.stringify(exported),
                );
            const network = daoService.Network.ETHEREUM_MAINNET;
            const imported = await actionComposerUtils.decodeActions(
                {
                    ...account,
                    actionDefaults: safe ? undefined : { daoId: 'dao-test' },
                    normalizeDecodedActions: (actions) =>
                        proposalActionsImportExportUtils.normalizeDecodedActions(
                            actions,
                            safe
                                ? undefined
                                : generateDao({ id: 'dao-test', network }),
                            { address: safeAddress, network },
                        ),
                },
                parsed.actions!,
            );

            act(() => list.handleRemoveAllActions());
            act(() => list.handleAddAction(imported));

            await expectActions(expected);
            expect(
                proposalActionsImportExportUtils.exportActionsToJSON(
                    await committedCalls(),
                ),
            ).toEqual(exported);
        });
    });
});

// What the user sees and edits must be what the transaction calls, whichever way the action was added.
describe('<ProposalActionsEditList /> component, with a call that has a registered form', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useDialogContextSpy = jest.spyOn(DialogProvider, 'useDialogContext');

    const importedGauge = '0x1111111111111111111111111111111111111111';
    const pickedGauge = '0x2222222222222222222222222222222222222222';
    const gaugeForm = /gaugeVoterActivateGaugeActionCreate.emptyCard.heading/;

    // Offers no action of its own, so that the form can only come from the registry.
    const gaugeAccount: IActionComposerAccount = {
        network: daoService.Network.ETHEREUM_MAINNET,
        actions: { items: [], groups: [], components: {} },
    };

    const buildData = (gauge: Hex) =>
        encodeFunctionData({ abi: [activateGaugeAbi], args: [gauge] });
    const buildAction = (type: string, gauge?: Hex) => ({
        ...generateProposalAction({
            type,
            data: gauge != null ? buildData(gauge) : '',
            value: '0',
            inputData: {
                function: activateGaugeAbi.name,
                contract: 'GaugeVoter',
                parameters: [{ name: '_gauge', type: 'address', value: gauge }],
            },
        }),
        daoId: 'dao-test',
    });

    beforeAll(() => {
        initGaugeVoterActionViews();
    });

    beforeEach(() => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
        useDialogContextSpy.mockReturnValue(generateDialogContext());
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useDialogContextSpy.mockReset();
    });

    // Renders the action, and returns how to get the call it commits to.
    const renderAction = (action: ReturnType<typeof buildAction>) => {
        const prepareActions: PrepareProposalActionMap = {};
        const context = {
            prepareActions,
            addPrepareAction: (
                type: string,
                prepare: PrepareProposalActionFunction,
            ) => {
                prepareActions[type] = prepare;
            },
        };
        let form: UseFormReturn<{ actions: IProposalActionData[] }>;

        const ActionsList = () => {
            const { actionsMerged, getArrayControls } =
                useProposalActionsField();

            return (
                <ProposalActionsEditList
                    account={gaugeAccount}
                    actionsMerged={actionsMerged}
                    getArrayControls={getArrayControls}
                />
            );
        };

        const FormHost = () => {
            form = useForm<{ actions: IProposalActionData[] }>({
                defaultValues: { actions: [action] as never },
            });

            return (
                <GukModulesProvider>
                    <CreateProposalFormProvider value={context}>
                        <FormProvider {...form}>
                            <ActionsList />
                        </FormProvider>
                    </CreateProposalFormProvider>
                </GukModulesProvider>
            );
        };

        render(<FormHost />);

        return async () => {
            const [call] = await proposalActionPreparationUtils.prepareActions({
                actions: form.getValues('actions'),
                prepareActions,
            });

            return call.data;
        };
    };

    it('edits an imported call in its decoded view, and commits to what it shows', async () => {
        const getCommittedData = renderAction(
            buildAction('Unknown', importedGauge),
        );

        expect(screen.queryByText(gaugeForm)).not.toBeInTheDocument();
        const gaugeField = screen.getByRole('textbox', { name: /^_gauge/ });
        expect(gaugeField).toHaveValue(importedGauge);
        expect(await getCommittedData()).toEqual(buildData(importedGauge));

        await userEvent.clear(gaugeField);
        await userEvent.type(gaugeField, pickedGauge);
        expect(await getCommittedData()).toEqual(buildData(pickedGauge));
    });

    it('commits to what is filled in a call built from an imported contract', async () => {
        const getCommittedData = renderAction(
            buildAction(ActionItemId.CUSTOM_ACTION),
        );

        await userEvent.type(
            screen.getByRole('textbox', { name: /^_gauge/ }),
            pickedGauge,
        );
        expect(await getCommittedData()).toEqual(buildData(pickedGauge));
    });

    it('edits an action of the type of the form with it, and commits to what is picked', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        const getCommittedData = renderAction(
            buildAction(GaugeVoterActionType.ACTIVATE_GAUGE),
        );

        expect(await screen.findByText(gaugeForm)).toBeInTheDocument();
        await userEvent.click(
            screen.getByRole('button', { name: /emptyCard.action/ }),
        );
        const { params } = open.mock.lastCall[1] as {
            params: IGaugeVoterSelectGaugeDialogParams;
        };
        act(() =>
            params.onGaugeSelected?.({
                address: pickedGauge,
                name: 'Gauge',
                links: [],
                metrics: {},
            } as unknown as IGauge),
        );
        expect(await getCommittedData()).toEqual(buildData(pickedGauge));
    });
});
