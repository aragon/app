import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import {
    FormProvider,
    type UseFormReturn,
    useForm,
    useWatch,
} from 'react-hook-form';
import { encodeFunctionData, erc20Abi, parseUnits, zeroAddress } from 'viem';
import * as wagmi from 'wagmi';
import * as financeService from '@/modules/finance/api/financeService';
import { FinanceDialogId } from '@/modules/finance/constants/financeDialogId';
import { generateToken } from '@/modules/finance/testUtils';
import { expectTransferRule } from '@/modules/governance/testUtils';
import { proposalActionPreparationUtils } from '@/modules/governance/utils/proposalActionPreparationUtils';
import * as daoService from '@/shared/api/daoService';
import * as DialogProvider from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import * as useTokenModule from '@/shared/hooks/useToken/useToken';
import {
    generateDao,
    generateDialogContext,
    generateReactQueryResultLoading,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import type { IProposalActionData } from '../../../createProposalFormDefinitions';
import { TransferAssetAction } from './transferAssetAction';

describe('<TransferAssetAction /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useTokenSpy = jest.spyOn(useTokenModule, 'useToken');
    const useTokenInfoSpy = jest.spyOn(financeService, 'useTokenInfo');
    const useReadContractSpy = jest.spyOn(wagmi, 'useReadContract');
    const useBalanceSpy = jest.spyOn(wagmi, 'useBalance');
    const useDialogContextSpy = jest.spyOn(DialogProvider, 'useDialogContext');

    const tokenAddress = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238';
    const receiverAddress = '0x2222222222222222222222222222222222222222';
    const rawAmount = '1234000000'; // 1234 tokens with 6 decimals

    const originalData = encodeFunctionData({
        abi: erc20Abi,
        functionName: 'transfer',
        args: [receiverAddress, BigInt(rawAmount)],
    });

    const resolvedToken = {
        name: 'USDC',
        symbol: 'USDC',
        decimals: 6,
        totalSupply: '1000000000000',
    };

    // Action shape produced by uploading a JSON file with an ERC20 transfer
    // (see normalizeTransferAction): placeholder 18-decimals token, amount '0'
    // and the real wei amount stored in rawAmount until decimals are fetched.
    const generateImportedAction = () => ({
        type: 'Transfer',
        to: tokenAddress,
        value: BigInt(0),
        data: originalData,
        inputData: {
            function: 'transfer',
            contract: 'USDC',
            parameters: [
                { name: '_to', type: 'address', value: receiverAddress },
                { name: '_value', type: 'uint256', value: rawAmount },
            ],
        },
        receiver: { address: receiverAddress },
        amount: '0',
        asset: {
            token: {
                address: tokenAddress,
                network: 'ethereum-mainnet',
                symbol: '',
                name: 'USDC',
                logo: '',
                decimals: 18,
                priceUsd: '0',
                totalSupply: null,
            },
            amount: undefined,
        },
        rawAmount,
        daoId: 'dao-test',
        meta: undefined,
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
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useTokenSpy.mockReset();
        useTokenInfoSpy.mockReset();
        useReadContractSpy.mockReset();
        useBalanceSpy.mockReset();
        useDialogContextSpy.mockReset();
    });

    // Mimics useProposalActionsField's actionsMerged: the action prop is the
    // live watched form value, as on the real create-proposal page.
    const WatchedAction = (props: {
        initialAction: Record<string, unknown>;
        chainId?: number;
    }) => {
        const watched = useWatch({ name: 'actions.0' });
        const action = { ...props.initialAction, ...(watched as object) };
        return (
            <TransferAssetAction
                action={action as unknown as IProposalActionData}
                chainId={props.chainId}
                index={0}
            />
        );
    };

    let getFormValues: any;
    let triggerForm: () => Promise<boolean>;

    // What the action commits to (publish, simulate, download, execute): the form holds only what the user picked.
    const committedCall = async () => {
        const [call] = await proposalActionPreparationUtils.prepareActions({
            actions: [getFormValues('actions.0')],
        });
        return call;
    };

    const Host = (props: {
        initialAction: Record<string, unknown>;
        chainId?: number;
    }) => {
        const methods = useForm({
            defaultValues: { actions: [props.initialAction] },
        });
        getFormValues = methods.getValues;
        triggerForm = () => methods.trigger();
        return (
            <GukModulesProvider>
                <FormProvider {...methods}>
                    <WatchedAction
                        chainId={props.chainId}
                        initialAction={props.initialAction}
                    />
                </FormProvider>
            </GukModulesProvider>
        );
    };

    const createTestComponent = (
        initialAction: Record<string, unknown>,
        chainId?: number,
    ) => <Host chainId={chainId} initialAction={initialAction} />;

    // Action shape the composer adds from its transfer item, before any asset is picked.
    const generateNewTransferAction = (extra?: Record<string, unknown>) => ({
        type: 'Transfer',
        from: '',
        to: zeroAddress,
        value: BigInt(0),
        data: '0x',
        inputData: { function: 'transfer', contract: 'Ether', parameters: [] },
        meta: undefined,
        ...extra,
    });

    // A new transfer has no asset selected yet.
    const openAssetSelection = async () =>
        userEvent.click(
            screen.getByRole('button', {
                name: /app.finance.assetInput.token.trigger/,
            }),
        );

    it('lists the indexed assets of the DAO of the action in DAO context', async () => {
        const openMock = jest.fn();
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open: openMock }),
        );
        render(
            createTestComponent(
                generateNewTransferAction({ daoId: 'dao-test' }),
            ),
        );

        await openAssetSelection();

        expect(openMock).toHaveBeenCalledWith(FinanceDialogId.ASSET_SELECTION, {
            params: expect.objectContaining({
                initialParams: {
                    queryParams: { daoId: 'dao-test', onlyParent: false },
                },
            }),
            stack: true,
        });
    });

    it('sends the transfer from the Safe of the action and lists its balances outside DAO context', async () => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof daoService.useDao
            >,
        );
        const openMock = jest.fn();
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open: openMock }),
        );
        const safeAddress = '0x3333333333333333333333333333333333333333';
        const network = daoService.Network.ETHEREUM_SEPOLIA;
        render(
            createTestComponent(
                generateNewTransferAction({ from: safeAddress }),
                networkDefinitions[network].id,
            ),
        );

        await openAssetSelection();

        expect(useDaoSpy).toHaveBeenCalledWith(
            { urlParams: { id: '' } },
            { enabled: false },
        );
        expect(openMock).toHaveBeenCalledWith(FinanceDialogId.ASSET_SELECTION, {
            params: expect.objectContaining({
                initialParams: { safe: { network, address: safeAddress } },
            }),
            stack: true,
        });
    });

    it('starts a new transfer with no asset', () => {
        render(createTestComponent(generateNewTransferAction()));

        expect(getFormValues('actions.0').asset).toBeUndefined();
    });

    it('selects the native currency for a transfer locked to it, with no token contract read', () => {
        render(
            createTestComponent(
                generateNewTransferAction({
                    type: 'TransferActionLocked',
                    lockedToken: zeroAddress,
                    daoId: 'dao-test',
                }),
            ),
        );

        expect(getFormValues('actions.0').asset.token).toEqual(
            expect.objectContaining({ address: zeroAddress, decimals: 18 }),
        );
        expect(useTokenSpy).not.toHaveBeenCalledWith(
            expect.objectContaining({ enabled: true }),
        );
    });

    it('throws outside DAO context when the action has no sender', () => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof daoService.useDao
            >,
        );
        const consoleErrorSpy = jest
            .spyOn(console, 'error')
            .mockImplementation(() => undefined);

        expect(() =>
            render(
                createTestComponent(
                    generateNewTransferAction(),
                    networkDefinitions[daoService.Network.ETHEREUM_SEPOLIA].id,
                ),
            ),
        ).toThrow();

        consoleErrorSpy.mockRestore();
    });

    it('initializes an imported action when token data is cached at mount', async () => {
        useTokenSpy.mockReturnValue({
            data: resolvedToken,
            isLoading: false,
            isError: false,
        });

        render(createTestComponent(generateImportedAction()));

        const action = getFormValues('actions.0');
        expect(action.amount).toEqual('1234');
        expect(action.asset.token.decimals).toEqual(6);
        expect(action.rawAmount).toBeUndefined();
        expect((await committedCall()).data).toEqual(originalData);
    });

    it('initializes an action imported for a Safe, keeping its calldata, from the sender and chain of the action', async () => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof daoService.useDao
            >,
        );
        useTokenSpy.mockReturnValue({
            data: resolvedToken,
            isLoading: false,
            isError: false,
        });
        const safeAddress = '0x3333333333333333333333333333333333333333';
        const network = daoService.Network.ETHEREUM_SEPOLIA;

        render(
            createTestComponent(
                {
                    ...generateImportedAction(),
                    daoId: undefined,
                    from: safeAddress,
                },
                networkDefinitions[network].id,
            ),
        );

        const action = getFormValues('actions.0');
        expect(action.amount).toEqual('1234');
        expect((await committedCall()).data).toEqual(originalData);
        expect(action.asset.token).toEqual(
            expect.objectContaining({ decimals: 6, network }),
        );
        expect(action.rawAmount).toBeUndefined();
        expect(useReadContractSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                args: [safeAddress],
                chainId: networkDefinitions[network].id,
            }),
        );
    });

    it('commits nothing while the token of an imported action is loading, and its calldata once it resolves', async () => {
        const { rerender } = render(
            createTestComponent(generateImportedAction()),
        );

        // Token details not fetched yet: nothing may be built from the placeholder decimals.
        expect(getFormValues('actions.0').rawAmount).toEqual(rawAmount);
        await expect(committedCall()).rejects.toThrow();

        act(() => {
            useTokenSpy.mockReturnValue({
                data: resolvedToken,
                isLoading: false,
                isError: false,
            });
        });
        rerender(createTestComponent(generateImportedAction()));

        const action = getFormValues('actions.0');
        expect(action.amount).toEqual('1234');
        expect(action.asset.token.decimals).toEqual(6);
        expect(action.rawAmount).toBeUndefined();
        expect((await committedCall()).data).toEqual(originalData);
    });

    it('sets the token logo fetched from the backend token info', () => {
        useTokenSpy.mockReturnValue({
            data: resolvedToken,
            isLoading: false,
            isError: false,
        });
        useTokenInfoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateToken({
                    address: tokenAddress,
                    logo: 'usdc-logo.png',
                }),
            }),
        );

        render(createTestComponent(generateImportedAction()));

        const action = getFormValues('actions.0');
        expect(action.asset.token.logo).toEqual('usdc-logo.png');
    });

    it('does not apply the fetched logo when the selected asset no longer matches the action token', () => {
        useTokenSpy.mockReturnValue({
            data: resolvedToken,
            isLoading: false,
            isError: false,
        });
        useTokenInfoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateToken({
                    address: tokenAddress,
                    logo: 'usdc-logo.png',
                }),
            }),
        );

        // Already initialized action where the user picked another asset in the meantime.
        const importedAction = generateImportedAction();
        const otherAssetAction = {
            ...importedAction,
            rawAmount: undefined,
            asset: {
                ...importedAction.asset,
                token: {
                    ...importedAction.asset.token,
                    address: '0x3333333333333333333333333333333333333333',
                },
            },
        };

        render(createTestComponent(otherAssetAction));

        const action = getFormValues('actions.0');
        expect(action.asset.token.logo).toEqual('');
    });

    // The decimals of the token are unknown: any amount would be encoded with a guessed unit (18 for a 6-decimals token
    // sends 10^12 times too much). The action stays refused, whatever the user types.
    it('refuses an imported ERC-20 transfer whose token cannot be read, and says so', async () => {
        useTokenSpy.mockReturnValue({
            data: null,
            isLoading: false,
            isError: true,
        });

        render(createTestComponent(generateImportedAction()));

        const user = userEvent.setup();
        const amountInput = screen.getByRole('spinbutton');
        await user.clear(amountInput);
        await user.type(amountInput, '7');

        expect(
            screen.getByText(/actionsImportExport.errors.tokenUnreadable/),
        ).toBeInTheDocument();
        expect(getFormValues('actions.0').rawAmount).toEqual(rawAmount);
        let isValid = true;
        await act(async () => {
            isValid = await triggerForm();
        });
        expect(isValid).toBe(false);
        await expect(committedCall()).rejects.toThrow();
    });

    // An allowed native send may only go to the target of its permission.
    it('shows the recipient of a transfer locked to one recipient, and does not let it change', () => {
        render(
            createTestComponent(
                generateNewTransferAction({
                    daoId: 'dao-test',
                    receiver: { address: receiverAddress },
                    lockedReceiver: receiverAddress,
                }),
            ),
        );

        expect(
            screen.getByRole('textbox', {
                name: /app.finance.transferAssetForm.receiver.label/,
            }),
        ).toBeDisabled();
    });

    it('encodes the transfer data for actions composed in the app', async () => {
        // Composer-created action: asset selected, amount typed in by the user after mount.
        const composedAmount = '5';
        const composedAction = {
            type: 'Transfer',
            to: tokenAddress,
            value: BigInt(0),
            data: '0x',
            inputData: undefined,
            receiver: { address: receiverAddress },
            amount: undefined,
            asset: {
                token: {
                    address: tokenAddress,
                    network: 'ethereum-mainnet',
                    symbol: 'TEST',
                    name: 'Test token',
                    logo: '',
                    decimals: 18,
                    priceUsd: '0',
                    totalSupply: null,
                },
                amount: '100',
            },
            daoId: 'dao-test',
            meta: undefined,
        };

        render(createTestComponent(composedAction));

        const user = userEvent.setup();
        await user.type(screen.getByRole('spinbutton'), composedAmount);

        const expectedData = encodeFunctionData({
            abi: erc20Abi,
            functionName: 'transfer',
            args: [receiverAddress, parseUnits(composedAmount, 18)],
        });

        expect(getFormValues('actions.0').amount).toEqual(composedAmount);
        expect(await committedCall()).toEqual(
            expect.objectContaining({
                data: expectedData,
                value: '0',
                to: tokenAddress,
            }),
        );
    });

    it('commits nothing, without crashing, when the amount field is left cleared', async () => {
        // A cleared amount is no amount: the transfer can't be built, so nothing is signed (no `transfer(to, 0)`).
        const composedAction = {
            type: 'Transfer',
            to: tokenAddress,
            value: BigInt(0),
            data: '0x',
            inputData: undefined,
            receiver: { address: receiverAddress },
            amount: undefined,
            asset: {
                token: {
                    address: tokenAddress,
                    network: 'ethereum-mainnet',
                    symbol: 'TEST',
                    name: 'Test token',
                    logo: '',
                    decimals: 18,
                    priceUsd: '0',
                    totalSupply: null,
                },
                amount: '100',
            },
            daoId: 'dao-test',
            meta: undefined,
        };

        render(createTestComponent(composedAction));

        const user = userEvent.setup();
        const amountInput = screen.getByRole('spinbutton');
        await user.type(amountInput, '5');
        await user.clear(amountInput);

        await expect(committedCall()).rejects.toThrow();
    });

    // The rule of `expectTransferRule`, checked after every step a user or an import can take. The action is the live
    // form value, read through a watch of the whole `actions` array the way the actions list hands it to its view.
    describe('native and ERC-20 encoding', () => {
        const receiver = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
        const otherReceiver = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
        const network = daoService.Network.ETHEREUM_MAINNET;

        const nativeAsset = {
            token: {
                address: zeroAddress,
                network,
                symbol: 'ETH',
                name: 'Ether',
                logo: '',
                decimals: 18,
                priceUsd: '0',
                totalSupply: null,
            },
            amount: '10',
        };
        const erc20Asset = {
            token: {
                address: tokenAddress,
                network,
                symbol: 'USDC',
                name: 'USDC',
                logo: '',
                decimals: 6,
                priceUsd: '0',
                totalSupply: null,
            },
            amount: '10000',
        };

        let form: UseFormReturn<{ actions: Record<string, unknown>[] }>;

        const ListedAction = () => {
            const actions = useWatch({ name: 'actions' }) as
                | Record<string, unknown>[]
                | undefined;
            const action = actions?.[0] ?? {};

            return (
                <TransferAssetAction
                    action={action as unknown as IProposalActionData}
                    index={0}
                />
            );
        };

        const FormHost = (props: {
            action: Record<string, unknown>;
            children?: ReactNode;
        }) => {
            form = useForm({ defaultValues: { actions: [props.action] } });

            return (
                <GukModulesProvider>
                    <FormProvider {...form}>
                        <ListedAction />
                    </FormProvider>
                </GukModulesProvider>
            );
        };

        const mount = (action: Record<string, unknown>) =>
            render(<FormHost action={action} />);

        // The fields of the view, written the way its inputs write them.
        const fill = (field: 'receiver' | 'amount' | 'asset', value: unknown) =>
            act(() => {
                form.setValue(
                    `actions.[0].${field}` as 'actions.0',
                    (field === 'receiver'
                        ? { address: value }
                        : value) as Record<string, unknown>,
                );
            });

        // Any later change in the form re-renders the list with the values the view wrote.
        const rerenderList = () =>
            act(() => {
                form.setValue('actions.0.meta' as 'actions.0', {});
            });

        const committed = async () => {
            const [call] = await proposalActionPreparationUtils.prepareActions({
                actions: [form.getValues('actions.0') as never],
            });
            return call;
        };

        const current = () =>
            form.getValues('actions.0') as {
                to?: string;
                value?: unknown;
                data?: string;
                asset?: { amount?: string };
            };

        // Remounts the view on the values already in the form, as when the step is left and re-entered.
        const remount = (unmount: () => void) => {
            const values = current();
            unmount();
            return mount(values);
        };

        const newTransfer = () =>
            generateNewTransferAction({ daoId: 'dao-test' });

        it('no asset picked: commits nothing', async () => {
            mount(newTransfer());
            fill('receiver', receiver);
            fill('amount', '1');
            rerenderList();

            await expect(committed()).rejects.toThrow();
        });

        it('native: changing the receiver moves the transfer to the new receiver', async () => {
            mount(newTransfer());
            fill('asset', nativeAsset);
            fill('receiver', receiver);
            fill('amount', '2');
            fill('receiver', otherReceiver);
            rerenderList();

            expectTransferRule(await committed(), {
                receiver: otherReceiver,
                amount: parseUnits('2', 18),
            });
        });

        it('native: receiver, amount and a re-render', async () => {
            mount(newTransfer());
            fill('asset', nativeAsset);
            fill('receiver', receiver);
            fill('amount', '3');
            rerenderList();

            expectTransferRule(await committed(), {
                receiver,
                amount: parseUnits('3', 18),
            });
        });

        // An amount above uint256 cannot be encoded. With the balance not known yet there is no max to stop it, so the
        // amount field itself must refuse it: submit and download validate the form first.
        it.each([
            ['ERC-20', { ...erc20Asset, amount: undefined }],
            ['native', { ...nativeAsset, amount: undefined }],
        ])(
            '%s: refuses an amount above uint256 and commits nothing',
            async (_, asset) => {
                mount(newTransfer());
                fill('asset', asset);
                fill('receiver', receiver);
                fill('amount', '1');
                rerenderList();

                fill('amount', '9'.repeat(80));
                rerenderList();

                let isValid = true;
                await act(async () => {
                    isValid = await form.trigger();
                });
                expect(isValid).toBe(false);
                expect(
                    form.getFieldState('actions.[0].amount' as 'actions.0')
                        .error,
                ).toBeDefined();
                // Nothing to commit: publish, simulate and download stop at the field error first.
                await expect(committed()).rejects.toThrow();
            },
        );

        // An amount with more decimal places than the token has would be rounded at commit: the call would send another
        // amount than the field shows. The field refuses it, and the commit builds nothing.
        it.each([
            [
                'ERC-20 (6 decimals)',
                { ...erc20Asset, amount: undefined },
                '1.9999999',
            ],
            [
                'native (18 decimals)',
                { ...nativeAsset, amount: undefined },
                `0.${'0'.repeat(18)}1`,
            ],
        ])(
            '%s: refuses an amount more precise than the token and commits nothing',
            async (_, asset, amount) => {
                mount(newTransfer());
                fill('asset', asset);
                fill('receiver', receiver);
                fill('amount', amount);
                rerenderList();

                let isValid = true;
                await act(async () => {
                    isValid = await form.trigger();
                });
                expect(isValid).toBe(false);
                expect(
                    form.getFieldState('actions.[0].amount' as 'actions.0')
                        .error,
                ).toBeDefined();
                await expect(committed()).rejects.toThrow();
            },
        );

        it('ERC-20, asset picked: receiver, amount and a re-render', async () => {
            mount(newTransfer());
            fill('asset', erc20Asset);
            fill('receiver', receiver);
            fill('amount', '4');
            rerenderList();

            expectTransferRule(await committed(), {
                receiver,
                amount: parseUnits('4', 6),
                token: tokenAddress,
            });

            fill('receiver', otherReceiver);
            fill('amount', '5');
            expectTransferRule(await committed(), {
                receiver: otherReceiver,
                amount: parseUnits('5', 6),
                token: tokenAddress,
            });
        });

        it('follows the asset when it changes from native to ERC-20 and back', async () => {
            mount(newTransfer());
            fill('asset', nativeAsset);
            fill('receiver', receiver);
            fill('amount', '1');
            rerenderList();
            expectTransferRule(await committed(), {
                receiver,
                amount: parseUnits('1', 18),
            });

            fill('asset', erc20Asset);
            fill('amount', '1');
            rerenderList();
            expectTransferRule(await committed(), {
                receiver,
                amount: parseUnits('1', 6),
                token: tokenAddress,
            });

            fill('asset', nativeAsset);
            fill('amount', '1');
            rerenderList();
            expectTransferRule(await committed(), {
                receiver,
                amount: parseUnits('1', 18),
            });
        });

        it.each([
            ['native', nativeAsset, 18, undefined],
            ['ERC-20', erc20Asset, 6, tokenAddress],
        ])(
            '%s: keeps the transfer when remounted on the values already in the form',
            async (_, asset, decimals, token) => {
                const { unmount } = mount(newTransfer());
                fill('asset', asset);
                fill('receiver', receiver);
                fill('amount', '6');
                rerenderList();

                remount(unmount);
                rerenderList();

                expectTransferRule(await committed(), {
                    receiver,
                    amount: parseUnits('6', decimals),
                    token,
                });
            },
        );

        // The shape `normalizeTransferAction` gives an imported native transfer.
        it('native, imported: keeps sending the native currency to the receiver', async () => {
            const amount = parseUnits('0.25', 18);
            mount({
                type: 'Transfer',
                to: receiver,
                value: amount.toString(),
                data: '0x',
                inputData: {
                    function: 'transfer',
                    contract: '',
                    parameters: [],
                },
                receiver: { address: receiver },
                amount: '0.25',
                asset: { ...nativeAsset, amount: undefined },
                daoId: 'dao-test',
                meta: undefined,
            });
            rerenderList();

            expectTransferRule(await committed(), { receiver, amount });
        });

        it('ERC-20, imported: sends the token once its decimals are known', async () => {
            useTokenSpy.mockReturnValue({
                data: generateToken({
                    ...resolvedToken,
                    address: tokenAddress,
                }),
                isLoading: false,
                isError: false,
            });
            mount({
                ...generateImportedAction(),
                receiver: { address: receiverAddress },
            });
            rerenderList();

            expectTransferRule(await committed(), {
                receiver: receiverAddress,
                amount: BigInt(rawAmount),
                token: tokenAddress,
            });
        });

        // The form holds what the user picked; the call is built at commit, never written back to the form.
        it('never writes the call into the form', async () => {
            mount(newTransfer());
            fill('asset', erc20Asset);
            fill('receiver', receiver);
            fill('amount', '4');
            rerenderList();

            expect(current()).toEqual(
                expect.objectContaining({
                    to: zeroAddress,
                    data: '0x',
                    value: BigInt(0),
                }),
            );
            expectTransferRule(await committed(), {
                receiver,
                amount: parseUnits('4', 6),
                token: tokenAddress,
            });
        });

        it('ERC-20, locked to a token: encodes nothing until the token is known, then sends it to the receiver', async () => {
            const lockedTransfer = generateNewTransferAction({
                type: 'TransferActionLocked',
                lockedToken: tokenAddress,
                daoId: 'dao-test',
            });
            const { unmount } = mount(lockedTransfer);
            fill('receiver', receiver);
            rerenderList();
            // No native currency in place of the token, and nothing to commit yet.
            expect(current().asset).toBeUndefined();
            await expect(committed()).rejects.toThrow();
            unmount();

            useTokenSpy.mockReturnValue({
                data: generateToken({
                    ...resolvedToken,
                    address: tokenAddress,
                }),
                isLoading: false,
                isError: false,
            });
            useReadContractSpy.mockReturnValue({
                data: BigInt(5_000_000),
            } as unknown as wagmi.UseReadContractReturnType);
            mount(lockedTransfer);
            fill('receiver', receiver);
            fill('amount', '7');
            rerenderList();

            expectTransferRule(await committed(), {
                receiver,
                amount: parseUnits('7', 6),
                token: tokenAddress,
            });
            // The sender's balance, in the token's own decimals.
            expect(current().asset?.amount).toBe('5');
        });
    });
});
