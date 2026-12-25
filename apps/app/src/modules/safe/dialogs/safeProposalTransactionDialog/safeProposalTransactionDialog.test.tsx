import { Dialog, GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
    encodeAbiParameters,
    type Hex,
    type Log,
    numberToHex,
    pad,
    type TransactionReceipt,
    toEventSelector,
} from 'viem';
import * as Wagmi from 'wagmi';
import * as WagmiActions from 'wagmi/actions';
import { wagmiConfig } from '@/modules/application/constants/wagmi';
import * as walletAccountApi from '@/modules/application/hooks/useWalletAccount';
import * as smartContractServiceApi from '@/modules/governance/api/smartContractService';
import {
    generateSafeConfirmation,
    generateSafeInfo,
} from '@/plugins/safeMultisigPlugin/testUtils/generators';
import {
    generateSppProposal,
    generateSppStage,
} from '@/plugins/sppPlugin/testUtils/generators';
import * as daoServiceApi from '@/shared/api/daoService';
import { Network } from '@/shared/api/daoService';
import type {
    ISafeInfoResponse,
    ISafeMultisigTransaction,
} from '@/shared/api/safeService';
import * as safeServiceApi from '@/shared/api/safeService';
import * as safeInfoApi from '@/shared/api/safeService/queries/useSafeInfo';
import * as transactionServiceApi from '@/shared/api/transactionService';
import { DialogProvider } from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import * as networkSwitchApi from '@/shared/hooks/useNetworkSwitch';
import {
    generateReactQueryResultSuccess,
    generateSafeNextNonceResponse,
} from '@/shared/testUtils';
import { pendingTransactionManager } from '@/shared/utils/pendingTransactionManager';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import type { ISafeProposalTransactionDialogParams } from './safeProposalTransactionDialog';
import { SafeProposalTransactionDialog } from './safeProposalTransactionDialog';

jest.mock('wagmi/actions', () => ({
    ...jest.requireActual('wagmi/actions'),
    call: jest.fn(),
    getBytecode: jest.fn(),
    getConnection: jest.fn(),
    getTransactionReceipt: jest.fn(),
    sendTransaction: jest.fn(),
    waitForTransactionReceipt: jest.fn(),
    watchConnection: jest.fn(),
}));

jest.mock('@safe-global/protocol-kit', () => ({
    ...jest.requireActual('@safe-global/protocol-kit'),
    __esModule: true,
    default: { init: jest.fn() },
    buildSignatureBytes: jest.fn(),
    EthSafeSignature: jest.fn(),
    EthSafeTransaction: jest.fn(),
}));

const lowerOwner = '0x0000000000000000000000000000000000000010' as const;
const owner = '0x0000000000000000000000000000000000000011' as const;
const thirdOwner = '0x0000000000000000000000000000000000000013' as const;
const secondOwner = '0x0000000000000000000000000000000000000012' as const;
const safeAddress = '0x0000000000000000000000000000000000000001' as const;
const pluginAddress = '0x0000000000000000000000000000000000000021' as const;
const zeroAddress = '0x0000000000000000000000000000000000000000' as const;
const network = Network.ETHEREUM_SEPOLIA;
const chainId = networkDefinitions[network].id;
const intentId = `safe-proposal:${network}:${safeAddress.toLowerCase()}:proposal-id:0:vote`;
const safeTxHash = `0x${'1'.repeat(64)}` as Hex;
const submittedHash = `0x${'2'.repeat(64)}` as Hex;
const signatureData = `0x${'3'.repeat(130)}` as Hex;

const protocolKitModule = jest.requireMock('@safe-global/protocol-kit') as {
    default: { init: jest.Mock };
    buildSignatureBytes: jest.Mock;
    generatePreValidatedSignature: jest.Mock;
    EthSafeSignature: jest.Mock;
    EthSafeTransaction: jest.Mock;
};
const useWalletAccountSpy = jest.spyOn(walletAccountApi, 'useWalletAccount');
const useNetworkSwitchSpy = jest.spyOn(networkSwitchApi, 'useNetworkSwitch');
const useProposeSpy = jest.spyOn(safeServiceApi, 'useProposeSafeTransaction');
const useConfirmSpy = jest.spyOn(safeServiceApi, 'useConfirmSafeTransaction');
const getSafeInfoSpy = jest.spyOn(safeServiceApi.safeService, 'getSafeInfo');

const useDaoSpy = jest.spyOn(daoServiceApi, 'useDao');
const actualUseTransactionStatus = transactionServiceApi.useTransactionStatus;
const useTransactionStatusSpy = jest.spyOn(
    transactionServiceApi,
    'useTransactionStatus',
);
const useSafeInfoSpy = jest.spyOn(safeInfoApi, 'useSafeInfo');
const getSafeNextNonceSpy = jest.spyOn(
    safeServiceApi.safeService,
    'getSafeNextNonce',
);
const getPendingTransactionsSpy = jest.spyOn(
    safeServiceApi.safeService,
    'getSafePendingTransactions',
);
const getTransactionHistorySpy = jest.spyOn(
    safeServiceApi.safeService,
    'getSafeTransactionHistory',
);
const syncSafeTransactionSpy = jest.spyOn(
    safeServiceApi.safeService,
    'syncSafeTransaction',
);
const useReadContractSpy = jest.spyOn(Wagmi, 'useReadContract');
const usePublicClientSpy = jest.spyOn(Wagmi, 'usePublicClient');
const decodeTransactionsSpy = jest.spyOn(
    smartContractServiceApi.smartContractService,
    'decodeTransactionsLight',
);
const getTransactionStatusSpy = jest.spyOn(
    transactionServiceApi.transactionService,
    'getTransactionStatus',
);

let safeInfo: ISafeInfoResponse;
let serviceTransaction: ISafeMultisigTransaction | undefined;
let proposeMutateAsync: jest.Mock;
let confirmMutateAsync: jest.Mock;
let protocolKit: {
    createTransaction: jest.Mock;
    getTransactionHash: jest.Mock;
    signTypedData: jest.Mock;
    getThreshold: jest.Mock;
    getOwners: jest.Mock;
    getNonce: jest.Mock;
    getEncodedTransaction: jest.Mock;
};
let safeTransaction: {
    data: {
        to: string;
        value: string;
        data: string;
        operation: 0 | 1;
        safeTxGas: string;
        baseGas: string;
        gasPrice: string;
        gasToken: string;
        refundReceiver: string;
        nonce: number;
    };
    addSignature: jest.Mock;
    encodedSignatures: jest.Mock;
};

const makePage = (
    results: ISafeMultisigTransaction[],
    next: string | null = null,
) => ({
    count: results.length,
    next,
    previous: null,
    results,
    meta: {
        source: 'safe-api',
        fetchedAt: '2026-01-01T00:00:00Z',
        stale: false,
    },
});

const makeTransaction = (
    overrides: Partial<ISafeMultisigTransaction> = {},
): ISafeMultisigTransaction => ({
    nonce: '0',
    safeTxHash,
    from: owner,
    to: pluginAddress,
    value: '0',
    data: '0xreport',
    operation: 0,
    safeTxGas: '0',
    baseGas: '0',
    gasPrice: '0',
    gasToken: zeroAddress,
    refundReceiver: zeroAddress,
    confirmations: [],
    confirmationsRequired: 2,
    signatures: null,
    isExecuted: false,
    isSuccessful: null,
    submissionDate: '2026-01-01T00:00:00Z',
    ...overrides,
});

const createSafeTransaction = (): void => {
    const executionSignatures: unknown[] = [];
    safeTransaction = {
        data: {
            to: pluginAddress,
            value: '0',
            data: '0xreport',
            operation: 0,
            safeTxGas: '0',
            baseGas: '0',
            gasPrice: '0',
            gasToken: zeroAddress,
            refundReceiver: zeroAddress,
            nonce: 0,
        },
        addSignature: jest.fn((signature: unknown) => {
            executionSignatures.push(signature);
        }),
        encodedSignatures: jest.fn(() =>
            protocolKitModule.buildSignatureBytes(executionSignatures),
        ),
    };

    protocolKit = {
        createTransaction: jest.fn().mockResolvedValue(safeTransaction),
        getTransactionHash: jest.fn().mockResolvedValue(safeTxHash),
        signTypedData: jest.fn().mockResolvedValue({
            signer: owner,
            data: signatureData,
            isContractSignature: false,
            staticPart: jest.fn(),
            dynamicPart: jest.fn(),
        }),
        getThreshold: jest.fn().mockResolvedValue(2),
        getOwners: jest.fn().mockResolvedValue([owner, secondOwner]),
        getNonce: jest.fn(() => Promise.resolve(safeTransaction.data.nonce)),
        getEncodedTransaction: jest
            .fn()
            .mockImplementation(
                () =>
                    `0xexecTransaction${protocolKitModule.buildSignatureBytes(
                        executionSignatures,
                    )}`,
            ),
    };

    protocolKitModule.default.init.mockResolvedValue(protocolKit);
    const actualBuildSignatureBytes = jest.requireActual<{
        buildSignatureBytes: (signatures: unknown[]) => string;
    }>('@safe-global/protocol-kit').buildSignatureBytes;
    protocolKitModule.buildSignatureBytes.mockImplementation(
        actualBuildSignatureBytes,
    );
    protocolKitModule.EthSafeSignature.mockImplementation(
        (signer: string, data: Hex, isContractSignature: boolean) => ({
            signer,
            data,
            isContractSignature,
            staticPart: jest.fn(),
            dynamicPart: jest.fn(),
        }),
    );
    protocolKitModule.EthSafeTransaction.mockImplementation(
        () => safeTransaction,
    );

    jest.mocked(WagmiActions.call).mockResolvedValue({ data: pad('0x01') });
    jest.mocked(WagmiActions.getConnection).mockReturnValue({
        address: owner,
        chainId,
        status: 'connected',
        connector: {
            getProvider: jest.fn().mockResolvedValue({ request: jest.fn() }),
        },
    } as never);
};

const makeParams = (
    overrides: Partial<ISafeProposalTransactionDialogParams> = {},
): ISafeProposalTransactionDialogParams => ({
    daoId: 'dao-id',
    proposal: generateSppProposal({
        id: 'proposal-id',
        network,
        pluginAddress,
        proposalIndex: '0',
    }),
    externalAddress: safeAddress,
    stage: generateSppStage({ stageIndex: 0 }),
    isVeto: false,
    bundleExecution: true,
    intentId,
    onExecuted: jest.fn(),
    onSafeStateChange: jest.fn().mockResolvedValue(undefined),
    ...overrides,
});

const renderDialog = (
    overrides: Partial<ISafeProposalTransactionDialogParams> = {},
    queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
        },
    }),
) => {
    const content = () => (
        <GukModulesProvider>
            <QueryClientProvider client={queryClient}>
                <DialogProvider>
                    <Dialog.Root open={true}>
                        <SafeProposalTransactionDialog
                            location={{
                                id: intentId,
                                params: makeParams(overrides),
                            }}
                        />
                    </Dialog.Root>
                </DialogProvider>
            </QueryClientProvider>
        </GukModulesProvider>
    );
    const result = render(content());
    return {
        ...result,
        queryClient,
        rerenderDialog: () => result.rerender(content()),
    };
};

const SafeConfirmationObserver = () => {
    const { data } = safeServiceApi.useSafePendingTransactions({
        urlParams: { network, address: safeAddress },
    });
    const transaction = data?.results[0];

    return (
        <output data-testid="safe-confirmation-count">
            {`${transaction?.confirmations.length ?? 0}/${transaction?.confirmationsRequired ?? 2}`}
        </output>
    );
};

const actionLabels = {
    loading: 'app.safe.safeProposalTransactionDialog.actions.loading',
    signSubmit: 'app.safe.safeProposalTransactionDialog.actions.sign_submit',
    execute: 'app.safe.safeProposalTransactionDialog.actions.execute',
    resume: 'app.safe.safeProposalTransactionDialog.actions.resume',
    retry: 'app.shared.transactionDialog.footer.retry',
} as const;

const clickPrimary = async (name: string): Promise<void> => {
    await userEvent.click(screen.getByRole('button', { name }));
};

const waitForAction = async (name: string): Promise<void> => {
    await waitFor(() => {
        expect(screen.getByRole('button', { name })).toBeEnabled();
    });
};

const waitForSignStep = async (): Promise<void> => {
    await waitForAction(actionLabels.signSubmit);
};

const waitForExecuteStep = async (): Promise<void> => {
    await waitForAction(actionLabels.execute);
};

const acceptNewProposal = (): void => {
    proposeMutateAsync.mockImplementation(
        (params: {
            body: {
                safeTransactionData: typeof safeTransaction.data;
                safeTxHash: string;
                senderSignature: Hex;
            };
        }) => {
            const {
                safeTransactionData,
                safeTxHash: acceptedHash,
                senderSignature,
            } = params.body;
            serviceTransaction = makeTransaction({
                nonce: safeTransactionData.nonce.toString(),
                safeTxHash: acceptedHash,
                to: safeTransactionData.to,
                value: safeTransactionData.value,
                data: safeTransactionData.data,
                operation: safeTransactionData.operation,
                safeTxGas: safeTransactionData.safeTxGas,
                baseGas: safeTransactionData.baseGas,
                gasPrice: safeTransactionData.gasPrice,
                gasToken: safeTransactionData.gasToken,
                refundReceiver: safeTransactionData.refundReceiver,
                confirmations: [
                    generateSafeConfirmation({
                        owner,
                        signature: senderSignature,
                    }),
                ],
                confirmationsRequired: 1,
            });
            return Promise.resolve();
        },
    );
};

const configureThresholdOne = (params?: {
    nonce?: number;
    currentNonce?: number;
    nextNonce?: number;
}): void => {
    safeInfo.threshold = 1;
    const nonce = params?.nonce ?? 0;
    const currentNonce = params?.currentNonce ?? nonce;
    const nextNonce = params?.nextNonce ?? nonce;
    safeTransaction.data.nonce = nonce;
    protocolKit.getThreshold.mockResolvedValue(1);
    protocolKit.getOwners.mockResolvedValue([owner]);
    acceptNewProposal();
    getSafeNextNonceSpy.mockResolvedValue(
        generateSafeNextNonceResponse({
            nextNonce: nextNonce.toString(),
            currentNonce: currentNonce.toString(),
        }),
    );
};

const zeroHash = `0x${'0'.repeat(64)}` as Hex;

const baseLog = {
    blockHash: zeroHash,
    blockNumber: BigInt(0),
    logIndex: 0,
    transactionHash: submittedHash,
    transactionIndex: 0,
    removed: false,
};

const baseReceipt = {
    blockHash: zeroHash,
    blockNumber: BigInt(0),
    contractAddress: null,
    cumulativeGasUsed: BigInt(0),
    effectiveGasPrice: BigInt(0),
    from: owner,
    gasUsed: BigInt(0),
    logsBloom: `0x${'0'.repeat(512)}` as Hex,
    to: safeAddress,
    transactionHash: submittedHash,
    transactionIndex: 0,
    type: 'eip1559',
} satisfies Omit<TransactionReceipt, 'status' | 'logs'>;
type TestTransactionReceipt = TransactionReceipt & {
    chainId: number;
};

const receiptWithLogs = (
    logs: TestTransactionReceipt['logs'],
    status: TestTransactionReceipt['status'] = 'success',
): TestTransactionReceipt => ({
    ...baseReceipt,
    chainId,
    status,
    logs,
});

const safeExecutionLog = (
    hash: Hex = safeTxHash,
    failure = false,
): Log<bigint, number, false> => ({
    ...baseLog,
    address: safeAddress,
    topics: [
        toEventSelector(
            failure
                ? 'ExecutionFailure(bytes32,uint256)'
                : 'ExecutionSuccess(bytes32,uint256)',
        ),
        hash,
    ],
    data: pad('0x01'),
});

const reportLog = (params?: {
    emitter?: Hex;
    proposalId?: bigint;
    stageIndex?: number;
    data?: Hex;
}): Log<bigint, number, false> => ({
    ...baseLog,
    address: params?.emitter ?? pluginAddress,
    topics: [
        toEventSelector('ProposalResultReported(uint256,uint16,address)'),
        pad(numberToHex(params?.proposalId ?? BigInt(0))),
        pad(numberToHex(params?.stageIndex ?? 0)),
        pad(safeAddress),
    ],
    data: params?.data ?? '0x',
});

const successfulReceipt = (includeReport = true): TestTransactionReceipt =>
    receiptWithLogs([
        safeExecutionLog(),
        ...(includeReport ? [reportLog()] : []),
    ]);
beforeEach(() => {
    serviceTransaction = undefined;
    safeInfo = generateSafeInfo({
        address: safeAddress,
        owners: [owner, secondOwner],
        threshold: 2,
        version: '1.4.1',
    });
    proposeMutateAsync = jest.fn().mockResolvedValue({});
    confirmMutateAsync = jest.fn().mockResolvedValue({});

    useWalletAccountSpy.mockReturnValue({
        address: owner,
        chainId,
        isConnecting: false,
        isReconnecting: false,
    });
    useNetworkSwitchSpy.mockReturnValue({
        requiredChainId: chainId,
        isCrossNetworkTransaction: false,
        networkName: 'Sepolia',
        switchChainStatus: 'idle',
        withNetworkSwitch: (callback) => callback(),
    });
    getSafeInfoSpy.mockResolvedValue(safeInfo);
    useSafeInfoSpy.mockReturnValue({
        data: safeInfo,
        isLoading: false,
        isError: false,
        error: null,
    } as never);
    useDaoSpy.mockReturnValue({ data: undefined } as never);
    useTransactionStatusSpy.mockReturnValue(
        generateReactQueryResultSuccess({ data: { isProcessed: false } }),
    );
    useProposeSpy.mockReturnValue({ mutateAsync: proposeMutateAsync } as never);
    useConfirmSpy.mockReturnValue({ mutateAsync: confirmMutateAsync } as never);
    getSafeNextNonceSpy.mockResolvedValue(
        generateSafeNextNonceResponse({
            nextNonce: '0',
            currentNonce: '0',
        }),
    );
    getPendingTransactionsSpy.mockImplementation(async () =>
        makePage(serviceTransaction == null ? [] : [serviceTransaction]),
    );
    getTransactionHistorySpy.mockResolvedValue(makePage([]));
    syncSafeTransactionSpy.mockResolvedValue(undefined);
    useReadContractSpy.mockReturnValue({
        data: undefined,
        isPending: true,
        isLoading: true,
        isError: false,
    } as never);
    usePublicClientSpy.mockReturnValue(undefined);
    decodeTransactionsSpy.mockResolvedValue([]);
    jest.mocked(WagmiActions.watchConnection).mockReturnValue(jest.fn());
    jest.mocked(WagmiActions.getBytecode).mockResolvedValue(undefined);
    jest.mocked(WagmiActions.sendTransaction).mockResolvedValue(submittedHash);
    jest.mocked(WagmiActions.waitForTransactionReceipt).mockReset();
    jest.mocked(WagmiActions.getTransactionReceipt).mockReset();
    createSafeTransaction();
    pendingTransactionManager.clearActive();
    sessionStorage.clear();
});

afterEach(() => {
    pendingTransactionManager.clearActive();
    sessionStorage.clear();
    jest.clearAllMocks();
});

describe('SafeProposalTransactionDialog', () => {
    it('has the only approving owner sign first, then executes without proposing', async () => {
        configureThresholdOne();
        jest.mocked(WagmiActions.waitForTransactionReceipt).mockResolvedValue(
            successfulReceipt(),
        );
        renderDialog();
        const action = await screen.findByRole('button', {
            name: actionLabels.execute,
        });
        await waitFor(() => expect(action).toBeEnabled());
        expect(
            screen.queryByRole('button', { name: actionLabels.signSubmit }),
        ).not.toBeInTheDocument();
        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.review.signedExecution',
            ),
        ).toBeInTheDocument();
        await userEvent.click(action);

        await waitFor(() =>
            expect(WagmiActions.sendTransaction).toHaveBeenCalledTimes(1),
        );
        expect(protocolKit.signTypedData).toHaveBeenCalledTimes(1);
        expect(safeTransaction.addSignature).toHaveBeenCalledTimes(1);
        expect(safeTransaction.addSignature).toHaveBeenCalledWith(
            expect.objectContaining({ signer: owner, data: signatureData }),
        );
        expect(proposeMutateAsync).not.toHaveBeenCalled();
        expect(confirmMutateAsync).not.toHaveBeenCalled();
    });

    it('bundles the sender approval with existing confirmations', async () => {
        const existing = makeTransaction({
            confirmations: [
                generateSafeConfirmation({
                    owner: lowerOwner,
                    signature: `0x${'4'.repeat(130)}`,
                }),
            ],
            confirmationsRequired: 2,
        });
        serviceTransaction = existing;
        safeInfo.owners = [lowerOwner, owner];
        protocolKit.getOwners.mockResolvedValue([lowerOwner, owner]);
        jest.mocked(WagmiActions.waitForTransactionReceipt).mockResolvedValue(
            successfulReceipt(),
        );

        renderDialog({ pendingTransaction: existing });
        await waitForExecuteStep();
        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.review.bundledExecution',
            ),
        ).toBeInTheDocument();
        await clickPrimary(actionLabels.execute);

        await waitFor(() =>
            expect(WagmiActions.sendTransaction).toHaveBeenCalledTimes(1),
        );
        expect(protocolKit.signTypedData).not.toHaveBeenCalled();
        expect(proposeMutateAsync).not.toHaveBeenCalled();
        expect(confirmMutateAsync).not.toHaveBeenCalled();

        const expectedSignature =
            protocolKitModule.generatePreValidatedSignature(owner);
        expect(safeTransaction.addSignature).toHaveBeenCalledTimes(2);
        expect(safeTransaction.addSignature).toHaveBeenCalledWith(
            expectedSignature,
        );
        expect(safeTransaction.addSignature).toHaveBeenCalledWith(
            expect.objectContaining({
                signer: lowerOwner,
                data: `0x${'4'.repeat(130)}`,
            }),
        );
        const expectedExistingSignature = protocolKitModule.EthSafeSignature(
            lowerOwner,
            `0x${'4'.repeat(130)}`,
            false,
        );
        const expectedEncodedSignatures = protocolKitModule.buildSignatureBytes(
            [expectedSignature, expectedExistingSignature],
        );
        expect(safeTransaction.encodedSignatures()).toBe(
            expectedEncodedSignatures,
        );
        expect(
            jest.mocked(WagmiActions.sendTransaction).mock.calls[0][1].data,
        ).toContain(expectedEncodedSignatures);
    });

    it('refuses a contract wallet that would have to sign first', async () => {
        configureThresholdOne();
        jest.mocked(WagmiActions.getBytecode).mockResolvedValue('0x1234');

        renderDialog();
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);

        expect(
            await screen.findByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.contractWalletUnsupported',
            ),
        ).toBeInTheDocument();
        expect(WagmiActions.sendTransaction).not.toHaveBeenCalled();
    });

    it('does not send an execution whose nonce was used since the last check', async () => {
        configureThresholdOne();
        protocolKit.getNonce.mockResolvedValue(1);

        renderDialog();
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);

        expect(
            await screen.findByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.replaced',
            ),
        ).toBeInTheDocument();
        expect(WagmiActions.sendTransaction).not.toHaveBeenCalled();
    });

    it('does not double-count a sender confirmation during bundled execution', async () => {
        const existing = makeTransaction({
            confirmations: [
                generateSafeConfirmation({
                    owner,
                    signature: signatureData,
                }),
            ],
            confirmationsRequired: 1,
        });
        safeInfo.threshold = 1;
        protocolKit.getThreshold.mockResolvedValue(1);
        serviceTransaction = existing;
        jest.mocked(WagmiActions.waitForTransactionReceipt).mockResolvedValue(
            successfulReceipt(),
        );

        renderDialog({ pendingTransaction: existing });
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);

        await waitFor(() =>
            expect(WagmiActions.sendTransaction).toHaveBeenCalledTimes(1),
        );
        expect(safeTransaction.addSignature).toHaveBeenCalledTimes(1);
        expect(safeTransaction.addSignature).toHaveBeenCalledWith(
            expect.objectContaining({ signer: owner, data: signatureData }),
        );
        expect(protocolKit.signTypedData).not.toHaveBeenCalled();
        expect(proposeMutateAsync).not.toHaveBeenCalled();
        expect(confirmMutateAsync).not.toHaveBeenCalled();
    });

    it('keeps review retryable when reconnection exposes only persisted connector metadata', async () => {
        const existing = makeTransaction();
        serviceTransaction = existing;
        renderDialog({ pendingTransaction: existing });
        await waitForSignStep();
        const connected = WagmiActions.getConnection(wagmiConfig);
        jest.mocked(WagmiActions.getConnection).mockReturnValue({
            ...connected,
            status: 'reconnecting',
            connector: {
                id: 'injected',
                name: 'Injected',
                type: 'injected',
                uid: 'persisted',
            },
        } as never);

        await clickPrimary(actionLabels.signSubmit);
        expect(
            screen.queryByText(/getProvider.*is not a function/),
        ).not.toBeInTheDocument();
        expect(
            await screen.findByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.providerUnavailable',
            ),
        ).toBeInTheDocument();
        expect(protocolKit.signTypedData).not.toHaveBeenCalled();
        expect(proposeMutateAsync).not.toHaveBeenCalled();
        expect(confirmMutateAsync).not.toHaveBeenCalled();
        expect(WagmiActions.sendTransaction).not.toHaveBeenCalled();

        jest.mocked(WagmiActions.getConnection).mockReturnValue(connected);
        await clickPrimary(actionLabels.retry);
        await waitFor(() => {
            expect(
                screen.getByText(
                    'app.safe.safeProposalTransactionDialog.confirmationRecorded',
                ),
            ).toBeInTheDocument();
        });
        expect(protocolKit.signTypedData).toHaveBeenCalled();
    });

    it('waits for reconnection before preparing a new transaction', async () => {
        useWalletAccountSpy.mockReturnValue({
            address: owner,
            chainId,
            isConnecting: false,
            isReconnecting: true,
        });
        const view = renderDialog();
        await act(async () => {
            await Promise.resolve();
        });
        expect(
            screen.getByRole('button', {
                name: 'app.safe.safeProposalTransactionDialog.actions.loading',
            }),
        ).toBeDisabled();
        expect(getSafeNextNonceSpy).not.toHaveBeenCalled();

        useWalletAccountSpy.mockReturnValue({
            address: owner,
            chainId,
            isConnecting: false,
            isReconnecting: false,
        });
        view.rerenderDialog();
        await waitForSignStep();
        expect(protocolKit.signTypedData).not.toHaveBeenCalled();
    });

    it('confirms an existing exact transaction when this owner is missing', async () => {
        const existing = makeTransaction({
            confirmations: [
                generateSafeConfirmation({
                    owner: secondOwner,
                    signature: `0x${'4'.repeat(130)}`,
                }),
            ],
            confirmationsRequired: 2,
        });
        serviceTransaction = existing;
        confirmMutateAsync.mockImplementation(() => {
            serviceTransaction = {
                ...existing,
                confirmations: [
                    ...existing.confirmations,
                    generateSafeConfirmation({
                        owner,
                        signature: signatureData,
                    }),
                ],
            };
            return Promise.resolve();
        });

        renderDialog({ bundleExecution: false, pendingTransaction: existing });
        await waitForSignStep();
        await clickPrimary(actionLabels.signSubmit);

        await waitFor(() => {
            expect(confirmMutateAsync).toHaveBeenCalledWith(
                expect.objectContaining({
                    body: expect.objectContaining({ signature: signatureData }),
                }),
            );
        });
        expect(proposeMutateAsync).not.toHaveBeenCalled();
        expect(syncSafeTransactionSpy).toHaveBeenCalledWith({
            urlParams: { network, address: safeAddress, safeTxHash },
        });
    });

    it('refreshes the confirmation observer when Done follows delayed service visibility', async () => {
        let serviceIndexed = false;
        const confirmedTransaction = makeTransaction({
            confirmations: [
                generateSafeConfirmation({
                    owner,
                    signature: signatureData,
                }),
            ],
            confirmationsRequired: 2,
        });
        getPendingTransactionsSpy.mockImplementation(async () =>
            makePage(serviceIndexed ? [confirmedTransaction] : []),
        );
        const queryClient = new QueryClient({
            defaultOptions: {
                queries: { retry: false },
            },
        });
        const onSafeStateChange = () =>
            queryClient.invalidateQueries({
                queryKey:
                    safeServiceApi.safeServiceKeys.safePendingTransactions({
                        urlParams: { network, address: safeAddress },
                    }),
            });

        renderDialog(
            {
                bundleExecution: false,
                onSafeStateChange,
            },
            queryClient,
        );
        render(
            <QueryClientProvider client={queryClient}>
                <SafeConfirmationObserver />
            </QueryClientProvider>,
        );

        await waitFor(() =>
            expect(
                screen.getByTestId('safe-confirmation-count'),
            ).toHaveTextContent('0/2'),
        );
        await waitForSignStep();
        await clickPrimary(actionLabels.signSubmit);
        await waitFor(() =>
            expect(
                screen.getByText(
                    'app.safe.safeProposalTransactionDialog.confirmationRecorded',
                ),
            ).toBeInTheDocument(),
        );
        expect(screen.getByTestId('safe-confirmation-count')).toHaveTextContent(
            '0/2',
        );

        serviceIndexed = true;
        await clickPrimary('app.safe.safeProposalTransactionDialog.completion');
        await waitFor(() =>
            expect(
                screen.getByTestId('safe-confirmation-count'),
            ).toHaveTextContent('1/2'),
        );
    });

    it('confirms a newly prepared envelope when another owner races it into the queue', async () => {
        renderDialog({ bundleExecution: false });
        await waitForSignStep();

        serviceTransaction = makeTransaction({
            confirmations: [
                generateSafeConfirmation({
                    owner: secondOwner,
                    signature: `0x${'4'.repeat(130)}`,
                }),
            ],
            confirmationsRequired: 2,
        });

        await clickPrimary(actionLabels.signSubmit);

        await waitFor(() => {
            expect(confirmMutateAsync).toHaveBeenCalledWith(
                expect.objectContaining({
                    body: expect.objectContaining({ signature: signatureData }),
                }),
            );
        });
        expect(proposeMutateAsync).not.toHaveBeenCalled();
    });

    it('does not treat a local signature as service acceptance', async () => {
        configureThresholdOne();
        let resolvePost: (() => void) | undefined;
        proposeMutateAsync.mockImplementation(
            () =>
                new Promise<void>((resolve) => {
                    resolvePost = resolve;
                }),
        );

        renderDialog({ bundleExecution: false });
        await waitForSignStep();
        await clickPrimary(actionLabels.signSubmit);
        await waitFor(() => expect(proposeMutateAsync).toHaveBeenCalled());

        expect(
            screen.queryByRole('button', { name: actionLabels.execute }),
        ).toBeNull();
        expect(
            screen.queryByText(
                'app.safe.safeProposalTransactionDialog.completion',
            ),
        ).toBeNull();
        expect(WagmiActions.sendTransaction).not.toHaveBeenCalled();

        resolvePost?.();
        await waitFor(() =>
            expect(
                screen.getByText(
                    'app.safe.safeProposalTransactionDialog.confirmationRecorded',
                ),
            ).toBeInTheDocument(),
        );
        expect(WagmiActions.sendTransaction).not.toHaveBeenCalled();
    });
    it('reconciles an unknown service error without reposting', async () => {
        const error = new safeServiceApi.SafeServiceError(
            safeServiceApi.SafeServiceErrorCode.UPSTREAM_ERROR,
            'service unavailable',
            500,
        );
        proposeMutateAsync.mockRejectedValue(error);

        renderDialog();
        await waitForSignStep();
        await clickPrimary(actionLabels.signSubmit);

        await waitFor(() => {
            expect(screen.getByText('service unavailable')).toBeInTheDocument();
        });
        expect(proposeMutateAsync).toHaveBeenCalledTimes(1);

        await clickPrimary(actionLabels.retry);
        await waitFor(() => {
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.serviceAcceptanceUnknown',
                ),
            ).toBeInTheDocument();
        });
        expect(proposeMutateAsync).toHaveBeenCalledTimes(1);
        expect(confirmMutateAsync).not.toHaveBeenCalled();
    });

    it('offers Retry when preparation fails', async () => {
        getSafeInfoSpy.mockRejectedValueOnce(new Error('prepare failed'));

        renderDialog();

        await waitFor(() => {
            expect(screen.getByText('prepare failed')).toBeInTheDocument();
            expect(
                screen.getByRole('button', {
                    name: actionLabels.retry,
                }),
            ).toBeEnabled();
        });
        await clickPrimary(actionLabels.retry);
        await waitForSignStep();
    });

    it('offers Retry after a rejected network switch and prepares on retry', async () => {
        let switchAttempt = 0;
        let rejectSwitch: ((error: unknown) => void) | undefined;
        useNetworkSwitchSpy.mockReturnValue({
            requiredChainId: chainId,
            isCrossNetworkTransaction: true,
            networkName: 'Sepolia',
            switchChainStatus: 'pending',
            withNetworkSwitch: (onSend, onError) => {
                if (switchAttempt++ === 0) {
                    rejectSwitch = onError;
                    return;
                }
                onSend();
            },
        });

        renderDialog();
        await waitFor(() => {
            expect(
                screen.getByRole('button', { name: actionLabels.loading }),
            ).toBeDisabled();
        });
        expect(getSafeNextNonceSpy).not.toHaveBeenCalled();

        act(() => {
            rejectSwitch?.(new Error('User rejected the network switch'));
        });
        await waitFor(() => {
            expect(
                screen.getByText('User rejected the network switch'),
            ).toBeInTheDocument();
            expect(
                screen.getByRole('button', { name: actionLabels.retry }),
            ).toBeEnabled();
        });

        await clickPrimary(actionLabels.retry);
        await waitForSignStep();
        expect(protocolKit.signTypedData).not.toHaveBeenCalled();
    });

    it('does not show execution success from a submitted hash alone', async () => {
        const onExecuted = jest.fn();
        const pendingError = new Error('receipt pending');
        jest.mocked(WagmiActions.waitForTransactionReceipt).mockRejectedValue(
            pendingError,
        );
        jest.mocked(WagmiActions.getTransactionReceipt).mockRejectedValue(
            pendingError,
        );
        protocolKit.getThreshold.mockResolvedValue(1);
        protocolKit.getOwners.mockResolvedValue([owner]);
        safeInfo.threshold = 1;
        serviceTransaction = makeTransaction({
            confirmations: [
                generateSafeConfirmation({
                    owner,
                    signature: signatureData,
                }),
            ],
            confirmationsRequired: 1,
        });

        renderDialog({ pendingTransaction: serviceTransaction, onExecuted });
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);
        await waitFor(() => {
            expect(WagmiActions.sendTransaction).toHaveBeenCalled();
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.executionPending',
                ),
            ).toBeInTheDocument();
        });

        expect(onExecuted).not.toHaveBeenCalled();
        expect(
            screen.queryByText(
                'app.safe.safeProposalTransactionDialog.completion',
            ),
        ).not.toBeInTheDocument();
    });

    it('keeps recovery custody when the receipt is unmatched', async () => {
        const onExecuted = jest.fn();
        const registerSubmittedSpy = jest.spyOn(
            pendingTransactionManager,
            'registerSubmitted',
        );
        protocolKit.getThreshold.mockResolvedValue(1);
        protocolKit.getOwners.mockResolvedValue([owner]);
        safeInfo.threshold = 1;
        serviceTransaction = makeTransaction({
            confirmations: [
                generateSafeConfirmation({
                    owner,
                    signature: signatureData,
                }),
            ],
            confirmationsRequired: 1,
        });
        jest.mocked(WagmiActions.waitForTransactionReceipt).mockResolvedValue(
            receiptWithLogs([]),
        );

        renderDialog({ pendingTransaction: serviceTransaction, onExecuted });
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);
        await waitFor(() => {
            expect(registerSubmittedSpy).toHaveBeenCalled();
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.executionPending',
                ),
            ).toBeInTheDocument();
        });
        const [registeredIntentId] = registerSubmittedSpy.mock.calls[0];
        expect(registeredIntentId).toBe(intentId);
        expect(pendingTransactionManager.get(intentId)).toBeDefined();
        expect(onExecuted).not.toHaveBeenCalled();
    });

    it('preserves a successful handoff when invalidation throws', async () => {
        const onExecuted = jest.fn();
        const onSafeStateChange = jest
            .fn()
            .mockRejectedValue(new Error('invalidation failed'));
        protocolKit.getThreshold.mockResolvedValue(1);
        protocolKit.getOwners.mockResolvedValue([owner]);
        safeInfo.threshold = 1;
        serviceTransaction = makeTransaction({
            confirmations: [
                generateSafeConfirmation({
                    owner,
                    signature: signatureData,
                }),
            ],
            confirmationsRequired: 1,
        });
        jest.mocked(WagmiActions.waitForTransactionReceipt).mockResolvedValue(
            receiptWithLogs([
                safeExecutionLog(),
                reportLog({
                    data: encodeAbiParameters([{ type: 'bool' }], [true]),
                }),
            ]),
        );

        const view = renderDialog({
            pendingTransaction: serviceTransaction,
            onExecuted,
            onSafeStateChange,
        });
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);
        await waitFor(() => {
            expect(WagmiActions.waitForTransactionReceipt).toHaveBeenCalled();
        });
        expect(onExecuted).not.toHaveBeenCalled();

        jest.spyOn(view.queryClient, 'invalidateQueries').mockRejectedValue(
            new Error('cache refresh failed'),
        );
        useTransactionStatusSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: { isProcessed: true, slug: 'safe-proposal' },
            }),
        );
        act(() => view.rerenderDialog());

        await waitFor(() => {
            expect(onExecuted).toHaveBeenCalledWith(submittedHash);
        });
        expect(pendingTransactionManager.get(intentId)).toBeUndefined();
        expect(
            screen.queryByText('invalidation failed'),
        ).not.toBeInTheDocument();
    });
    it('routes completed execution through the enabled indexing query before completion', async () => {
        const onExecuted = jest.fn();
        let resolveStatus!: (status: {
            isProcessed: boolean;
            slug: string;
        }) => void;
        const statusResponse = new Promise<{
            isProcessed: boolean;
            slug: string;
        }>((resolve) => {
            resolveStatus = resolve;
        });
        useTransactionStatusSpy.mockImplementation(actualUseTransactionStatus);
        getTransactionStatusSpy.mockImplementation(() => statusResponse);
        protocolKit.getThreshold.mockResolvedValue(1);
        protocolKit.getOwners.mockResolvedValue([owner]);
        safeInfo.threshold = 1;
        serviceTransaction = makeTransaction({
            confirmations: [
                generateSafeConfirmation({
                    owner,
                    signature: signatureData,
                }),
            ],
            confirmationsRequired: 1,
        });
        jest.mocked(WagmiActions.waitForTransactionReceipt).mockResolvedValue(
            receiptWithLogs([
                safeExecutionLog(),
                reportLog({
                    data: encodeAbiParameters([{ type: 'bool' }], [true]),
                }),
            ]),
        );

        renderDialog({
            pendingTransaction: serviceTransaction,
            onExecuted,
        });
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);
        await waitFor(() =>
            expect(WagmiActions.waitForTransactionReceipt).toHaveBeenCalled(),
        );
        await waitFor(() =>
            expect(getTransactionStatusSpy).toHaveBeenCalledTimes(1),
        );

        expect(
            screen.getByRole('button', { name: actionLabels.execute }),
        ).toBeDisabled();
        expect(
            screen.queryByText(
                'app.safe.safeProposalTransactionDialog.completion',
            ),
        ).not.toBeInTheDocument();

        await act(async () => {
            resolveStatus({ isProcessed: true, slug: 'safe-proposal' });
            await statusResponse;
        });
        await waitFor(() =>
            expect(
                screen.getByRole('button', {
                    name: 'app.safe.safeProposalTransactionDialog.completion',
                }),
            ).toBeEnabled(),
        );
        await waitFor(() =>
            expect(onExecuted).toHaveBeenCalledWith(submittedHash),
        );
    });

    it('refuses to sign when the reviewed envelope hash changes', async () => {
        const mismatch = `0x${'9'.repeat(64)}` as Hex;
        protocolKit.getTransactionHash.mockResolvedValue(safeTxHash);
        serviceTransaction = makeTransaction();

        renderDialog({ pendingTransaction: serviceTransaction });
        await waitForSignStep();
        protocolKit.getTransactionHash.mockResolvedValue(mismatch);
        await clickPrimary(actionLabels.signSubmit);
        await waitFor(() => {
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.hashMismatch',
                ),
            ).toBeInTheDocument();
        });
        expect(protocolKit.signTypedData).not.toHaveBeenCalled();
    });
    it('refuses a queued report that disappeared before review', async () => {
        const pending = makeTransaction();
        getPendingTransactionsSpy.mockResolvedValue(makePage([]));
        getTransactionHistorySpy.mockResolvedValue(makePage([]));

        renderDialog({ pendingTransaction: pending });
        await waitFor(() => {
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.reportUnavailable',
                ),
            ).toBeInTheDocument();
        });

        expect(
            screen.queryByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.reportGone',
            ),
        ).toBeNull();
        expect(protocolKit.signTypedData).not.toHaveBeenCalled();
        expect(proposeMutateAsync).not.toHaveBeenCalled();
    });

    it('does not claim a missing report is gone when the queue read is partial', async () => {
        const pending = makeTransaction();
        const other = makeTransaction({
            safeTxHash: `0x${'8'.repeat(64)}`,
        });
        getPendingTransactionsSpy
            .mockResolvedValueOnce(
                makePage([other], 'https://safe.example/pending?page=2'),
            )
            .mockResolvedValueOnce(makePage([]));
        getTransactionHistorySpy.mockResolvedValue(makePage([]));

        renderDialog({ pendingTransaction: pending });
        await waitFor(() => {
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.reportUnavailable',
                ),
            ).toBeInTheDocument();
        });

        expect(
            screen.queryByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.reportGone',
            ),
        ).toBeNull();
        expect(protocolKit.signTypedData).not.toHaveBeenCalled();
    });

    it.each([
        {
            name: 'a new report with a consumed nonce',
            pending: false,
            nextNonce: '6',
            currentNonce: '6',
            message:
                'app.plugins.safeMultisig.safeMultisigSubmitVote.nonceConsumed',
        },
        {
            name: 'a new report with a competing nonce',
            pending: false,
            nextNonce: '6',
            currentNonce: '0',
            message:
                'app.plugins.safeMultisig.safeMultisigSubmitVote.nonceContested',
        },
        {
            name: 'an existing report whose nonce was consumed',
            pending: true,
            nextNonce: '6',
            currentNonce: '6',
            message: 'app.plugins.safeMultisig.safeMultisigSubmitVote.replaced',
        },
    ])(
        'does not sign after review detects $name',
        async ({ pending: hasPending, nextNonce, currentNonce, message }) => {
            const pending = makeTransaction({ nonce: '0' });
            getSafeNextNonceSpy.mockResolvedValue(
                generateSafeNextNonceResponse({
                    nextNonce: '0',
                    currentNonce: '0',
                }),
            );
            if (hasPending) {
                serviceTransaction = pending;
            }

            renderDialog(
                hasPending ? { pendingTransaction: pending } : undefined,
            );
            await waitForSignStep();
            getSafeNextNonceSpy.mockResolvedValue(
                generateSafeNextNonceResponse({
                    nextNonce,
                    currentNonce,
                }),
            );
            await clickPrimary(actionLabels.signSubmit);

            await waitFor(() => {
                expect(screen.getByText(message)).toBeInTheDocument();
            });
            expect(protocolKit.signTypedData).not.toHaveBeenCalled();
            expect(confirmMutateAsync).not.toHaveBeenCalled();
            expect(proposeMutateAsync).not.toHaveBeenCalled();
        },
    );

    it('uses fresh service confirmations instead of stale queue props', async () => {
        const pending = makeTransaction({
            confirmations: [
                generateSafeConfirmation({
                    owner: secondOwner,
                    signature: `0x${'4'.repeat(130)}`,
                }),
            ],
            confirmationsRequired: 2,
        });
        serviceTransaction = makeTransaction({
            confirmations: [
                generateSafeConfirmation({
                    owner,
                    signature: signatureData,
                }),
                generateSafeConfirmation({
                    owner: secondOwner,
                    signature: `0x${'4'.repeat(130)}`,
                }),
            ],
            confirmationsRequired: 2,
        });

        renderDialog({ pendingTransaction: pending });
        await waitForExecuteStep();

        expect(protocolKit.signTypedData).not.toHaveBeenCalled();
        expect(confirmMutateAsync).not.toHaveBeenCalled();
    });

    it('rechecks owner authority before execution', async () => {
        configureThresholdOne();
        protocolKit.getOwners.mockResolvedValue([secondOwner]);

        renderDialog();
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);

        await waitFor(() => {
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.authorityChanged',
                ),
            ).toBeInTheDocument();
        });
        expect(WagmiActions.sendTransaction).not.toHaveBeenCalled();
    });

    it('rechecks the Safe threshold before execution', async () => {
        configureThresholdOne();

        renderDialog();
        await waitForExecuteStep();

        protocolKit.getThreshold.mockResolvedValue(2);
        await clickPrimary(actionLabels.execute);

        await waitFor(() => {
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.authorityChanged',
                ),
            ).toBeInTheDocument();
        });
        expect(WagmiActions.sendTransaction).not.toHaveBeenCalled();
    });

    it('keeps a simulation rejection before any execution is submitted', async () => {
        configureThresholdOne();
        jest.mocked(WagmiActions.call).mockRejectedValue(new Error('GS026'));

        renderDialog();
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);

        await waitFor(() => {
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.executionRejected',
                ),
            ).toBeInTheDocument();
        });
        expect(WagmiActions.sendTransaction).not.toHaveBeenCalled();
    });

    it('signs the reviewed Safe transaction as EIP-712 data', async () => {
        configureThresholdOne();

        renderDialog({ bundleExecution: false });
        await waitForSignStep();
        expect(protocolKit.signTypedData).not.toHaveBeenCalled();
        await clickPrimary(actionLabels.signSubmit);
        await waitFor(() => {
            expect(protocolKit.signTypedData).toHaveBeenCalledWith(
                safeTransaction,
            );
        });
    });

    it('still collects the owner confirmation in sign-only mode after quorum', async () => {
        const existing = makeTransaction({
            confirmations: [
                generateSafeConfirmation({
                    owner: secondOwner,
                    signature: `0x${'4'.repeat(130)}`,
                }),
            ],
            confirmationsRequired: 1,
        });
        safeInfo.owners = [owner, secondOwner];
        safeInfo.threshold = 1;
        protocolKit.getOwners.mockResolvedValue([owner, secondOwner]);
        protocolKit.getThreshold.mockResolvedValue(1);
        serviceTransaction = existing;

        renderDialog({
            bundleExecution: false,
            pendingTransaction: existing,
        });
        await waitForSignStep();
        await clickPrimary(actionLabels.signSubmit);

        await waitFor(() => expect(confirmMutateAsync).toHaveBeenCalled());
        expect(protocolKit.signTypedData).toHaveBeenCalled();
        expect(WagmiActions.sendTransaction).not.toHaveBeenCalled();
    });

    it('executes a threshold-one bundled report in one wallet transaction', async () => {
        configureThresholdOne({ nonce: 6, currentNonce: 6, nextNonce: 6 });
        jest.mocked(WagmiActions.waitForTransactionReceipt).mockResolvedValue(
            successfulReceipt(),
        );

        renderDialog();
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);

        await waitFor(() => {
            expect(WagmiActions.waitForTransactionReceipt).toHaveBeenCalled();
        });
        expect(
            jest.mocked(WagmiActions.sendTransaction).mock.calls[0][1],
        ).toEqual(
            expect.objectContaining({
                data: expect.stringContaining('0xexecTransaction'),
            }),
        );
        expect(WagmiActions.waitForTransactionReceipt).toHaveBeenCalled();
    });

    it('reports an execute wallet rejection without creating recovery custody', async () => {
        configureThresholdOne();
        const rejection = Object.assign(
            new Error('User rejected the request'),
            { code: 4001 },
        );
        jest.mocked(WagmiActions.sendTransaction).mockRejectedValueOnce(
            rejection,
        );

        renderDialog();
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);

        await waitFor(() => {
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.executionWalletRejected',
                ),
            ).toBeInTheDocument();
        });
        expect(pendingTransactionManager.get(intentId)).toBeUndefined();
        expect(proposeMutateAsync).not.toHaveBeenCalled();
        expect(confirmMutateAsync).not.toHaveBeenCalled();
    });

    it('persists uncertain execution without trusting an error hash or retrying send', async () => {
        configureThresholdOne();
        const transportError = Object.assign(new Error('transport failed'), {
            hash: submittedHash,
        });
        jest.mocked(WagmiActions.sendTransaction).mockRejectedValueOnce(
            transportError,
        );

        renderDialog();
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);

        await waitFor(() => {
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.executionSubmissionUnknown',
                ),
            ).toBeInTheDocument();
        });

        const pending = pendingTransactionManager.get(intentId);
        expect(pending).toEqual(
            expect.objectContaining({
                status: 'PENDING',
                chainId,
                recovery: expect.any(Object),
            }),
        );
        expect(pending?.hash).toBeUndefined();

        const persisted = JSON.parse(
            sessionStorage.getItem('aragon.pendingTransactions') ?? '{}',
        ) as Record<string, { hash?: unknown }>;
        expect(persisted[intentId]).toEqual(
            expect.objectContaining({ status: 'PENDING', chainId }),
        );
        expect(persisted[intentId]).not.toHaveProperty('hash');

        await clickPrimary(actionLabels.retry);
        await waitFor(() => {
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.executionSubmissionUnknown',
                ),
            ).toBeInTheDocument();
        });
        expect(WagmiActions.sendTransaction).toHaveBeenCalledTimes(1);
    });
    it('executes a 2-of-3 envelope without a third owner signature', async () => {
        const existing = makeTransaction({
            confirmations: [
                generateSafeConfirmation({
                    owner,
                    signature: signatureData,
                }),
                generateSafeConfirmation({
                    owner: secondOwner,
                    signature: `0x${'4'.repeat(130)}`,
                }),
            ],
            confirmationsRequired: 2,
        });
        serviceTransaction = existing;
        protocolKit.getOwners.mockResolvedValue([
            owner,
            secondOwner,
            thirdOwner,
        ]);
        protocolKit.getThreshold.mockResolvedValue(2);
        jest.mocked(WagmiActions.waitForTransactionReceipt).mockResolvedValue(
            successfulReceipt(),
        );

        renderDialog({ pendingTransaction: existing });
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);

        await waitFor(() => {
            expect(WagmiActions.sendTransaction).toHaveBeenCalled();
        });
        expect(protocolKit.signTypedData).not.toHaveBeenCalled();
    });

    it('does not execute while the allocated nonce is behind the Safe queue', async () => {
        configureThresholdOne({ nonce: 7, currentNonce: 6, nextNonce: 7 });

        renderDialog();
        await waitForSignStep();
        await clickPrimary(actionLabels.signSubmit);
        await waitFor(() => expect(proposeMutateAsync).toHaveBeenCalled());

        expect(WagmiActions.sendTransaction).not.toHaveBeenCalled();
    });

    it('can stop after signing without executing onchain', async () => {
        configureThresholdOne({ nonce: 6, currentNonce: 6, nextNonce: 6 });

        renderDialog({ bundleExecution: false });
        await waitForSignStep();
        await clickPrimary(actionLabels.signSubmit);

        await waitFor(() => expect(proposeMutateAsync).toHaveBeenCalled());
        expect(WagmiActions.sendTransaction).not.toHaveBeenCalled();
    });

    it('requires the plugin report effect after a successful Safe event', async () => {
        configureThresholdOne();
        jest.mocked(WagmiActions.waitForTransactionReceipt).mockResolvedValue(
            successfulReceipt(false),
        );

        renderDialog();
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);

        await waitFor(() => {
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.executionRecordedNothing',
                ),
            ).toBeInTheDocument();
        });
    });

    it.each([
        {
            name: 'another contract',
            report: reportLog({ emitter: `0x${'cd'.repeat(20)}` as Hex }),
        },
        {
            name: 'another proposal',
            report: reportLog({ proposalId: BigInt(99) }),
        },
        {
            name: 'another stage',
            report: reportLog({ stageIndex: 7 }),
        },
    ])('rejects a report effect from $name', async ({ report }) => {
        configureThresholdOne();
        jest.mocked(WagmiActions.waitForTransactionReceipt).mockResolvedValue(
            receiptWithLogs([safeExecutionLog(), report]),
        );

        renderDialog();
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);

        await waitFor(() => {
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.executionRecordedNothing',
                ),
            ).toBeInTheDocument();
        });
    });

    it('reports an outer execution revert without claiming a result', async () => {
        configureThresholdOne();
        jest.mocked(WagmiActions.waitForTransactionReceipt).mockResolvedValue(
            receiptWithLogs([], 'reverted'),
        );

        renderDialog();
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);

        await waitFor(() => {
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.executionReverted',
                ),
            ).toBeInTheDocument();
        });
    });

    it('distinguishes an inner Safe call failure from an outer revert', async () => {
        configureThresholdOne();
        jest.mocked(WagmiActions.waitForTransactionReceipt).mockResolvedValue(
            receiptWithLogs([safeExecutionLog(safeTxHash, true)]),
        );

        renderDialog();
        await waitForExecuteStep();
        await clickPrimary(actionLabels.execute);

        await waitFor(() => {
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.executionInnerFailed',
                ),
            ).toBeInTheDocument();
        });
    });

    it('uses the Safe event signature and indexed topic for report effects', () => {
        expect(
            toEventSelector('ProposalResultReported(uint256,uint16,address)'),
        ).toBe(
            '0xbfaa970a350cc4e6c21888b5c4b888e2750f035ce824e40cfc7dc5f07e3936c5',
        );
        expect(reportLog().topics[1]).toBe(
            '0x0000000000000000000000000000000000000000000000000000000000000000',
        );
    });

    describe('analytics', () => {
        const trackSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');
        const getProps = (status: string) => ({
            flow: 'safe_proposal_result',
            network,
            status,
            proposalStage: 0,
        });

        beforeEach(() => {
            trackSpy.mockImplementation(() => undefined);
        });

        afterEach(() => {
            trackSpy.mockReset();
        });

        it('sends the Safe and the Safe transaction with the signature the service accepted, leaving the props as they are', async () => {
            const existing = makeTransaction({
                confirmations: [
                    generateSafeConfirmation({
                        owner: secondOwner,
                        signature: `0x${'4'.repeat(130)}`,
                    }),
                ],
                confirmationsRequired: 3,
            });
            serviceTransaction = existing;
            confirmMutateAsync.mockImplementation(() => {
                serviceTransaction = {
                    ...existing,
                    confirmations: [
                        ...existing.confirmations,
                        generateSafeConfirmation({
                            owner,
                            signature: signatureData,
                        }),
                    ],
                };
                return Promise.resolve();
            });

            renderDialog({
                bundleExecution: false,
                pendingTransaction: existing,
            });
            await waitForSignStep();
            await clickPrimary(actionLabels.signSubmit);

            await waitFor(() =>
                expect(trackSpy).toHaveBeenCalledWith(
                    'transaction_end',
                    getProps('service_accepted'),
                    {
                        targetNetwork: network,
                        targetAddress: safeAddress,
                        safeTxHash,
                    },
                ),
            );
            expect(trackSpy).toHaveBeenCalledWith(
                'transaction_stage',
                getProps('sign'),
                {
                    targetNetwork: network,
                    targetAddress: safeAddress,
                    safeTxHash,
                },
            );
        });

        it('sends the hash of the execution with its events once known', async () => {
            configureThresholdOne();
            jest.mocked(
                WagmiActions.waitForTransactionReceipt,
            ).mockResolvedValue(successfulReceipt());
            renderDialog();
            const action = await screen.findByRole('button', {
                name: actionLabels.execute,
            });
            await waitFor(() => expect(action).toBeEnabled());
            await userEvent.click(action);

            await waitFor(() =>
                expect(trackSpy).toHaveBeenCalledWith(
                    'transaction_stage',
                    getProps('executed'),
                    {
                        targetNetwork: network,
                        targetAddress: safeAddress,
                        safeTxHash,
                        transactionHash: submittedHash,
                    },
                ),
            );
            // The start of the execution precedes its hash.
            expect(trackSpy).toHaveBeenCalledWith(
                'transaction_stage',
                getProps('execute'),
                {
                    targetNetwork: network,
                    targetAddress: safeAddress,
                    safeTxHash,
                },
            );
        });

        describe('Safe signature and execution events', () => {
            const transactionPrivateProps = {
                targetNetwork: network,
                targetAddress: safeAddress,
                safeTxHash,
            };
            const executionPrivateProps = {
                ...transactionPrivateProps,
                transactionHash: submittedHash,
            };
            const ownerSignature = generateSafeConfirmation({
                owner,
                signature: signatureData,
            });
            const secondOwnerSignature = generateSafeConfirmation({
                owner: secondOwner,
                signature: `0x${'4'.repeat(130)}`,
            });
            const getEventNames = () =>
                trackSpy.mock.calls.map(([event]) => event);

            it('reports the signature the service accepted, with the confirmations before it', async () => {
                const existing = makeTransaction({
                    confirmations: [secondOwnerSignature],
                });
                serviceTransaction = existing;
                confirmMutateAsync.mockImplementation(() => {
                    serviceTransaction = {
                        ...existing,
                        confirmations: [secondOwnerSignature, ownerSignature],
                    };
                    return Promise.resolve();
                });

                renderDialog({
                    bundleExecution: false,
                    pendingTransaction: existing,
                });
                await waitForSignStep();
                await clickPrimary(actionLabels.signSubmit);

                const signProps = {
                    network,
                    confirmations: 1,
                    confirmationsRequired: 2,
                };
                await waitFor(() =>
                    expect(trackSpy).toHaveBeenCalledWith(
                        'safe_transaction_sign_success',
                        signProps,
                        transactionPrivateProps,
                    ),
                );
                expect(trackSpy).toHaveBeenCalledWith(
                    'safe_transaction_sign_start',
                    signProps,
                    transactionPrivateProps,
                );
                expect(getEventNames()).not.toContain(
                    'safe_transaction_sign_failed',
                );
            });

            it('reports a signature rejected in the wallet as failed at the sign step', async () => {
                const rejection = Object.assign(
                    new Error('User rejected the request'),
                    { code: 4001 },
                );
                protocolKit.signTypedData.mockRejectedValueOnce(rejection);

                renderDialog();
                await waitForSignStep();
                await clickPrimary(actionLabels.signSubmit);

                await waitFor(() =>
                    expect(trackSpy).toHaveBeenCalledWith(
                        'safe_transaction_sign_failed',
                        {
                            network,
                            confirmations: 0,
                            confirmationsRequired: 2,
                            status: 'wallet_rejected',
                            step: 'sign',
                        },
                        transactionPrivateProps,
                    ),
                );
            });

            it('reports an owner who signed elsewhere since the review as already confirmed', async () => {
                const existing = makeTransaction({
                    confirmations: [secondOwnerSignature],
                });
                serviceTransaction = existing;

                renderDialog({
                    bundleExecution: false,
                    pendingTransaction: existing,
                });
                await waitForSignStep();
                serviceTransaction = {
                    ...existing,
                    confirmations: [secondOwnerSignature, ownerSignature],
                };
                await clickPrimary(actionLabels.signSubmit);

                await waitFor(() =>
                    expect(trackSpy).toHaveBeenCalledWith(
                        'safe_transaction_sign_failed',
                        {
                            network,
                            confirmations: 1,
                            confirmationsRequired: 2,
                            step: 'check',
                            status: 'already_confirmed',
                        },
                        transactionPrivateProps,
                    ),
                );
                expect(protocolKit.signTypedData).not.toHaveBeenCalled();
            });

            it('reports a signature the execution would carry instead as not made', async () => {
                configureThresholdOne({
                    nonce: 7,
                    currentNonce: 6,
                    nextNonce: 7,
                });

                renderDialog();
                await waitForSignStep();
                getSafeNextNonceSpy.mockResolvedValue(
                    generateSafeNextNonceResponse({
                        nextNonce: '7',
                        currentNonce: '7',
                    }),
                );
                await clickPrimary(actionLabels.signSubmit);

                await waitFor(() =>
                    expect(trackSpy).toHaveBeenCalledWith(
                        'safe_transaction_sign_failed',
                        expect.objectContaining({
                            step: 'check',
                            status: 'executor_approval',
                        }),
                        transactionPrivateProps,
                    ),
                );
                expect(protocolKit.signTypedData).not.toHaveBeenCalled();
            });

            it('keeps a signature with an unknown service answer open, then reports it once the service shows it', async () => {
                proposeMutateAsync.mockRejectedValue(
                    new safeServiceApi.SafeServiceError(
                        safeServiceApi.SafeServiceErrorCode.UPSTREAM_ERROR,
                        'service unavailable',
                        500,
                    ),
                );

                renderDialog();
                await waitForSignStep();
                await clickPrimary(actionLabels.signSubmit);
                expect(
                    await screen.findByText('service unavailable'),
                ).toBeInTheDocument();
                expect(getEventNames()).not.toContain(
                    'safe_transaction_sign_failed',
                );

                serviceTransaction = makeTransaction({
                    confirmations: [ownerSignature],
                });
                await clickPrimary(actionLabels.retry);

                await waitFor(() =>
                    expect(trackSpy).toHaveBeenCalledWith(
                        'safe_transaction_sign_success',
                        { network, confirmations: 0, confirmationsRequired: 2 },
                        transactionPrivateProps,
                    ),
                );
                expect(
                    getEventNames().filter(
                        (event) => event === 'safe_transaction_sign_start',
                    ),
                ).toHaveLength(1);
                expect(getEventNames()).not.toContain(
                    'safe_transaction_sign_failed',
                );
            });

            it('reports an execution carrying the owner approval with no signature event', async () => {
                configureThresholdOne();
                jest.mocked(
                    WagmiActions.waitForTransactionReceipt,
                ).mockResolvedValue(successfulReceipt());

                renderDialog();
                await waitForExecuteStep();
                await clickPrimary(actionLabels.execute);

                const executeProps = { network, executorApproval: true };
                await waitFor(() =>
                    expect(trackSpy).toHaveBeenCalledWith(
                        'safe_transaction_execute_success',
                        executeProps,
                        executionPrivateProps,
                    ),
                );
                expect(trackSpy).toHaveBeenCalledWith(
                    'safe_transaction_execute_start',
                    executeProps,
                    transactionPrivateProps,
                );
                expect(
                    getEventNames().filter((event) =>
                        event.startsWith('safe_transaction_sign'),
                    ),
                ).toEqual([]);
            });

            it('leaves the owner approval out of an execution with the signatures already on the service', async () => {
                const existing = makeTransaction({
                    confirmations: [ownerSignature],
                    confirmationsRequired: 1,
                });
                safeInfo.threshold = 1;
                protocolKit.getThreshold.mockResolvedValue(1);
                serviceTransaction = existing;
                jest.mocked(
                    WagmiActions.waitForTransactionReceipt,
                ).mockResolvedValue(successfulReceipt());

                renderDialog({ pendingTransaction: existing });
                await waitForExecuteStep();
                await clickPrimary(actionLabels.execute);

                await waitFor(() =>
                    expect(trackSpy).toHaveBeenCalledWith(
                        'safe_transaction_execute_success',
                        { network },
                        executionPrivateProps,
                    ),
                );
                expect(trackSpy).toHaveBeenCalledWith(
                    'safe_transaction_execute_start',
                    { network },
                    transactionPrivateProps,
                );
            });

            it.each([
                {
                    case: 'an outer revert',
                    receipt: () => receiptWithLogs([], 'reverted'),
                    status: 'outer_revert',
                },
                {
                    case: 'an inner call failure',
                    receipt: () =>
                        receiptWithLogs([safeExecutionLog(safeTxHash, true)]),
                    status: 'execution_failure',
                },
                {
                    case: 'no report effect',
                    receipt: () => successfulReceipt(false),
                    status: 'effect_missing',
                },
            ])(
                'reports $case with the hash of the execution',
                async ({ receipt, status }) => {
                    configureThresholdOne();
                    jest.mocked(
                        WagmiActions.waitForTransactionReceipt,
                    ).mockResolvedValue(receipt());

                    renderDialog();
                    await waitForExecuteStep();
                    await clickPrimary(actionLabels.execute);

                    await waitFor(() =>
                        expect(trackSpy).toHaveBeenCalledWith(
                            'safe_transaction_execute_failed',
                            { network, executorApproval: true, status },
                            executionPrivateProps,
                        ),
                    );
                    expect(trackSpy).toHaveBeenCalledWith(
                        'transaction_failed',
                        getProps('EXECUTE'),
                        executionPrivateProps,
                    );
                },
            );

            it('reports an execution rejected in the wallet as failed', async () => {
                configureThresholdOne();
                const rejection = Object.assign(
                    new Error('User rejected the request'),
                    { code: 4001 },
                );
                jest.mocked(WagmiActions.sendTransaction).mockRejectedValueOnce(
                    rejection,
                );

                renderDialog();
                await waitForExecuteStep();
                await clickPrimary(actionLabels.execute);

                await waitFor(() =>
                    expect(trackSpy).toHaveBeenCalledWith(
                        'safe_transaction_execute_failed',
                        {
                            network,
                            executorApproval: true,
                            status: 'wallet_rejected',
                        },
                        transactionPrivateProps,
                    ),
                );
            });

            it('reports a check failing before the execution is set up as a started and failed execution', async () => {
                configureThresholdOne();
                renderDialog();
                await waitForExecuteStep();
                protocolKit.getOwners.mockResolvedValue([secondOwner]);
                await clickPrimary(actionLabels.execute);

                await waitFor(() =>
                    expect(trackSpy).toHaveBeenCalledWith(
                        'safe_transaction_execute_failed',
                        { network, errorClass: expect.any(String) },
                        transactionPrivateProps,
                    ),
                );
                expect(trackSpy).toHaveBeenCalledWith(
                    'safe_transaction_execute_start',
                    { network },
                    transactionPrivateProps,
                );
            });

            it('keeps an execution with an unknown submission open', async () => {
                configureThresholdOne();
                jest.mocked(WagmiActions.sendTransaction).mockRejectedValueOnce(
                    new Error('transport failed'),
                );

                renderDialog();
                await waitForExecuteStep();
                await clickPrimary(actionLabels.execute);

                expect(
                    await screen.findByText(
                        'app.plugins.safeMultisig.safeMultisigSubmitVote.executionSubmissionUnknown',
                    ),
                ).toBeInTheDocument();
                expect(getEventNames()).toContain(
                    'safe_transaction_execute_start',
                );
                expect(getEventNames()).not.toContain(
                    'safe_transaction_execute_failed',
                );
            });
        });
    });
});
