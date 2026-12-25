import type { EthSafeTransaction } from '@safe-global/protocol-kit';
import {
    decodeFunctionData,
    type Hex,
    InsufficientFundsError,
    pad,
    parseAbi,
    type TransactionReceipt,
    toEventSelector,
    UserRejectedRequestError,
} from 'viem';
import * as WagmiActions from 'wagmi/actions';
import { wagmiConfig } from '@/modules/application/constants/wagmi';
import {
    generateSafeConfirmation,
    generateSafeMultisigTransaction,
} from '@/plugins/safeMultisigPlugin/testUtils';
import { Network } from '@/shared/api/daoService';
import {
    type ISafeConfirmation,
    SafeServiceError,
    SafeServiceErrorCode,
    safeService,
    safeTransactionService,
} from '@/shared/api/safeService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { generateSafeNextNonceResponse } from '@/shared/testUtils/generators/safeResponse';
import { SafeExecutionOutcome } from '../safeExecutionOutcomeUtils';
import {
    type SafeProtocolKit,
    safeProtocolKitUtils,
} from '../safeProtocolKitUtils';
import { safeTransactionLookupUtils } from '../safeTransactionLookupUtils';
import {
    SafeExecutionPendingError,
    SafeExecutionSubmissionError,
} from './safeOperationErrors';
import { safeTransactionOperationUtils } from './safeTransactionOperationUtils';
import {
    type IExecuteSafeTransactionParams,
    SafeExecutionResult,
    SafeSignatureSubmission,
} from './safeTransactionOperationUtils.api';

// Named ESM exports of wagmi cannot be spied on, so it is the only module mock of this suite.
jest.mock('wagmi/actions', () => ({
    ...jest.requireActual('wagmi/actions'),
    call: jest.fn(),
    getBytecode: jest.fn(),
    getTransactionReceipt: jest.fn(),
    sendTransaction: jest.fn(),
    waitForTransactionReceipt: jest.fn(),
}));

describe('safeTransactionOperation utils', () => {
    const network = Network.ETHEREUM_SEPOLIA;
    const chainId = networkDefinitions[network].id;
    const safeAddress = `0x${'5a'.repeat(20)}`;
    const safeTxHash = `0x${'ab'.repeat(32)}` as Hex;
    const nonce = 7;

    // Named by their order, which is the order in which the Safe checks their approvals.
    const firstOwner = `0x${'11'.repeat(20)}`;
    const secondOwner = `0x${'22'.repeat(20)}`;
    const thirdOwner = `0x${'33'.repeat(20)}`;
    const stranger = `0x${'44'.repeat(20)}`;

    const senderSignature = `0x${'99'.repeat(64)}1b`;

    const callMock = jest.mocked(WagmiActions.call);
    const getBytecodeMock = jest.mocked(WagmiActions.getBytecode);
    const sendTransactionMock = jest.mocked(WagmiActions.sendTransaction);
    const waitForReceiptMock = jest.mocked(
        WagmiActions.waitForTransactionReceipt,
    );
    const getReceiptMock = jest.mocked(WagmiActions.getTransactionReceipt);

    const syncSpy = jest.spyOn(safeService, 'syncSafeTransaction');
    const proposeSpy = jest.spyOn(
        safeTransactionService,
        'proposeSafeTransaction',
    );
    const confirmSpy = jest.spyOn(
        safeTransactionService,
        'confirmSafeTransaction',
    );
    const findTransactionSpy = jest.spyOn(
        safeTransactionLookupUtils,
        'findTransaction',
    );
    const getNextNonceSpy = jest.spyOn(safeService, 'getSafeNextNonce');
    const buildTransactionSpy = jest.spyOn(
        safeProtocolKitUtils,
        'buildTransaction',
    );
    const buildRejectionSpy = jest.spyOn(
        safeProtocolKitUtils,
        'buildRejectionTransaction',
    );
    const getOwnerConnectionSpy = jest.spyOn(
        safeProtocolKitUtils,
        'getOwnerConnection',
    );

    const { EthSafeSignature, EthSafeTransaction: SafeTransaction } =
        jest.requireActual<typeof import('@safe-global/protocol-kit')>(
            '@safe-global/protocol-kit',
        );

    const syncParams = {
        urlParams: { network, address: safeAddress, safeTxHash },
    };

    const approvedBy = (owner: string): ISafeConfirmation =>
        generateSafeConfirmation({
            owner,
            signature: `0x${owner.slice(2, 4).repeat(64)}1b`,
        });

    const approvedOnchainBy = (owner: string): ISafeConfirmation =>
        generateSafeConfirmation({
            owner,
            signature: `${pad(owner as Hex)}${'0'.repeat(64)}01`,
        });

    const generateSafeTransaction = (): EthSafeTransaction =>
        new SafeTransaction({
            to: safeAddress,
            value: '0',
            data: '0x',
            operation: 0,
            safeTxGas: '0',
            baseGas: '0',
            gasPrice: '0',
            gasToken: `0x${'0'.repeat(40)}`,
            refundReceiver: `0x${'0'.repeat(40)}`,
            nonce,
        });

    const generateProtocolKit = (params?: {
        owners?: string[];
        threshold?: number;
        currentNonce?: number;
        sender?: string;
    }) => ({
        getOwners: jest
            .fn()
            .mockResolvedValue(
                params?.owners ?? [firstOwner, secondOwner, thirdOwner],
            ),
        getThreshold: jest.fn().mockResolvedValue(params?.threshold ?? 1),
        getNonce: jest.fn().mockResolvedValue(params?.currentNonce ?? nonce),
        getTransactionHash: jest.fn().mockResolvedValue(safeTxHash),
        getEncodedTransaction: jest.fn().mockResolvedValue('0xdeadbeef'),
        signTypedData: jest
            .fn()
            .mockResolvedValue(
                new EthSafeSignature(
                    params?.sender ?? firstOwner,
                    senderSignature,
                ),
            ),
    });

    const asKit = (kit: ReturnType<typeof generateProtocolKit>) =>
        kit as unknown as SafeProtocolKit;

    beforeEach(() => {
        syncSpy.mockResolvedValue(undefined);
        getOwnerConnectionSpy.mockReturnValue({} as never);
    });

    afterEach(() => {
        syncSpy.mockReset();
        proposeSpy.mockReset();
        confirmSpy.mockReset();
        findTransactionSpy.mockReset();
        getNextNonceSpy.mockReset();
        buildTransactionSpy.mockReset();
        buildRejectionSpy.mockReset();
        getOwnerConnectionSpy.mockReset();
        callMock.mockReset();
        getBytecodeMock.mockReset();
        sendTransactionMock.mockReset();
        waitForReceiptMock.mockReset();
        getReceiptMock.mockReset();
    });

    describe('readOwnerAuthority', () => {
        it('returns the owners, threshold and nonce read from the chain', async () => {
            const kit = generateProtocolKit({ threshold: 2 });

            await expect(
                safeTransactionOperationUtils.readOwnerAuthority({
                    protocolKit: asKit(kit),
                    owner: secondOwner,
                }),
            ).resolves.toEqual({
                owners: [firstOwner, secondOwner, thirdOwner],
                threshold: 2,
                currentNonce: nonce,
            });
        });

        it('refuses a wallet that is not a current owner', async () => {
            await expect(
                safeTransactionOperationUtils.readOwnerAuthority({
                    protocolKit: asKit(generateProtocolKit()),
                    owner: stranger,
                }),
            ).rejects.toMatchObject({ reason: 'notOwner' });
        });

        it('refuses a threshold the owners cannot reach', async () => {
            await expect(
                safeTransactionOperationUtils.readOwnerAuthority({
                    protocolKit: asKit(generateProtocolKit({ threshold: 4 })),
                    owner: firstOwner,
                }),
            ).rejects.toMatchObject({ reason: 'invalidThreshold' });
        });
    });

    describe('canSign', () => {
        it.each([
            { wallet: 'any wallet', safeVersion: '1.4.1', code: '0x60' },
            { wallet: 'an ordinary account', safeVersion: '1.3.0' },
            {
                wallet: 'an account that delegates to a contract',
                safeVersion: '1.3.0',
                code: `0xef0100${'12'.repeat(20)}`,
            },
        ])(
            'accepts $wallet on a Safe v$safeVersion',
            async ({ safeVersion, code }) => {
                getBytecodeMock.mockResolvedValue(code as Hex | undefined);

                await expect(
                    safeTransactionOperationUtils.canSign({
                        owner: firstOwner,
                        safeVersion,
                        chainId,
                    }),
                ).resolves.toBeTruthy();
            },
        );

        it('refuses a contract wallet on a Safe that cannot verify its signature', async () => {
            getBytecodeMock.mockResolvedValue('0x60');

            await expect(
                safeTransactionOperationUtils.canSign({
                    owner: firstOwner,
                    safeVersion: '1.3.0',
                    chainId,
                }),
            ).resolves.toBeFalsy();
        });
    });

    describe('buildSafeTransaction', () => {
        const transaction = generateSafeMultisigTransaction({
            safeTxHash,
            data: '0x1234',
            nonce: String(nonce),
        });

        it('rebuilds the reviewed transaction', async () => {
            const { data } =
                await safeTransactionOperationUtils.buildSafeTransaction({
                    protocolKit: asKit(generateProtocolKit()),
                    transaction,
                    expectedSafeTxHash: safeTxHash,
                });

            expect(data).toMatchObject({
                to: transaction.to,
                data: transaction.data,
                nonce,
            });
        });

        it('refuses fields that hash to anything but the reviewed transaction', async () => {
            const kit = generateProtocolKit();
            kit.getTransactionHash.mockResolvedValue(`0x${'2'.repeat(64)}`);

            await expect(
                safeTransactionOperationUtils.buildSafeTransaction({
                    protocolKit: asKit(kit),
                    transaction,
                    expectedSafeTxHash: safeTxHash,
                }),
            ).rejects.toMatchObject({ reason: 'hashMismatch' });
        });

        it('refuses a transaction other than the reviewed one', async () => {
            await expect(
                safeTransactionOperationUtils.buildSafeTransaction({
                    protocolKit: asKit(generateProtocolKit()),
                    transaction: {
                        ...transaction,
                        safeTxHash: `0x${'2'.repeat(64)}`,
                    },
                    expectedSafeTxHash: safeTxHash,
                }),
            ).rejects.toMatchObject({ reason: 'hashMismatch' });
        });
    });

    describe('prepareProposal', () => {
        const calls = [{ to: thirdOwner, value: '0', data: '0x1234' }];

        const prepareProposal = (
            kit: ReturnType<typeof generateProtocolKit>,
            owner = firstOwner,
        ) =>
            safeTransactionOperationUtils.prepareProposal({
                protocolKit: asKit(kit),
                owner,
                network,
                safeAddress,
                calls,
            });

        beforeEach(() =>
            buildTransactionSpy.mockImplementation((params) =>
                Promise.resolve(
                    generateSafeMultisigTransaction({
                        safeTxHash,
                        nonce: String(params.nonce),
                    }),
                ),
            ),
        );

        it.each([
            { label: 'the next free nonce of the queue', next: '9', used: 9 },
            {
                label: 'the nonce of the Safe when the service lags behind it',
                next: '5',
                used: 7,
            },
        ])('builds the transaction at $label', async ({ next, used }) => {
            getNextNonceSpy.mockResolvedValue(
                generateSafeNextNonceResponse({ nextNonce: next }),
            );
            const kit = generateProtocolKit({ threshold: 2 });

            const prepared = await prepareProposal(kit);

            expect(buildTransactionSpy).toHaveBeenCalledWith({
                protocolKit: kit,
                calls,
                nonce: used,
                threshold: 2,
            });
            expect(prepared).toMatchObject({
                threshold: 2,
                currentNonce: nonce,
                isApproved: false,
                transaction: { nonce: String(used) },
            });
            expect(prepared.safeTransaction.data.nonce).toBe(used);
        });

        it('refuses a wallet that is not an owner', async () => {
            getNextNonceSpy.mockResolvedValue(generateSafeNextNonceResponse());

            await expect(
                prepareProposal(generateProtocolKit(), stranger),
            ).rejects.toMatchObject({ reason: 'notOwner' });
            expect(buildTransactionSpy).not.toHaveBeenCalled();
        });
    });

    describe('prepareRejection', () => {
        const prepareRejection = (rejectedNonce: string) =>
            safeTransactionOperationUtils.prepareRejection({
                protocolKit: asKit(generateProtocolKit({ threshold: 2 })),
                owner: firstOwner,
                rejectedNonce,
            });

        it.each([
            { label: 'the current nonce', rejectedNonce: 7 },
            { label: 'a nonce queued further back', rejectedNonce: 9 },
        ])('builds the rejection of $label', async ({ rejectedNonce }) => {
            const transaction = generateSafeMultisigTransaction({
                safeTxHash,
                nonce: String(rejectedNonce),
            });
            buildRejectionSpy.mockResolvedValue(transaction);

            await expect(
                prepareRejection(String(rejectedNonce)),
            ).resolves.toMatchObject({ transaction, isApproved: false });
            expect(buildRejectionSpy).toHaveBeenCalledWith(
                expect.objectContaining({ nonce: rejectedNonce, threshold: 2 }),
            );
            expect(getNextNonceSpy).not.toHaveBeenCalled();
        });

        it('refuses a nonce the Safe already used', async () => {
            await expect(prepareRejection('6')).rejects.toMatchObject({
                reason: 'notExecutable',
            });
            expect(buildRejectionSpy).not.toHaveBeenCalled();
        });
    });

    describe('prepareApproval', () => {
        const prepareApproval = (
            kit: ReturnType<typeof generateProtocolKit> = generateProtocolKit(),
        ) =>
            safeTransactionOperationUtils.prepareApproval({
                protocolKit: asKit(kit),
                owner: firstOwner,
                network,
                safeAddress,
                safeTxHash,
            });

        const queued = (
            params?: Parameters<typeof generateSafeMultisigTransaction>[0],
        ) =>
            generateSafeMultisigTransaction({
                safeTxHash,
                nonce: String(nonce),
                ...params,
            });

        it.each([
            { label: 'nobody approved', confirmations: [], isApproved: false },
            {
                label: 'another owner approved',
                confirmations: [approvedBy(secondOwner)],
                isApproved: false,
            },
            {
                label: 'the owner approved',
                confirmations: [approvedBy(firstOwner)],
                isApproved: true,
            },
        ])(
            'reads a transaction $label',
            async ({ confirmations, isApproved }) => {
                const transaction = queued({ confirmations });
                findTransactionSpy.mockResolvedValue(transaction);

                await expect(prepareApproval()).resolves.toMatchObject({
                    transaction,
                    isApproved,
                });
            },
        );

        it('accepts a transaction that waits for its nonce', async () => {
            findTransactionSpy.mockResolvedValue(queued({ nonce: '9' }));

            await expect(prepareApproval()).resolves.toMatchObject({
                isApproved: false,
            });
        });

        it.each([
            { label: 'is gone from the service', transaction: undefined },
            { label: 'executed', transaction: queued({ isExecuted: true }) },
            {
                label: 'lost its nonce to another one',
                transaction: queued({ nonce: '6' }),
            },
        ])('refuses a transaction that $label', async ({ transaction }) => {
            findTransactionSpy.mockResolvedValue(transaction);

            await expect(prepareApproval()).rejects.toMatchObject({
                reason: 'notExecutable',
            });
        });

        it('refuses a wallet that is not an owner', async () => {
            findTransactionSpy.mockResolvedValue(queued());
            const kit = generateProtocolKit({ owners: [secondOwner] });

            await expect(prepareApproval(kit)).rejects.toMatchObject({
                reason: 'notOwner',
            });
        });

        it('refuses a transaction whose fields do not match its hash', async () => {
            findTransactionSpy.mockResolvedValue(queued());
            const kit = generateProtocolKit();
            kit.getTransactionHash.mockResolvedValue(`0x${'2'.repeat(64)}`);

            await expect(prepareApproval(kit)).rejects.toMatchObject({
                reason: 'hashMismatch',
            });
        });
    });

    describe('prepareExecution', () => {
        const prepareExecution = (
            transaction?: Parameters<typeof generateSafeMultisigTransaction>[0],
            kit = generateProtocolKit({ threshold: 2 }),
        ) => {
            findTransactionSpy.mockResolvedValue(
                generateSafeMultisigTransaction({
                    safeTxHash,
                    nonce: String(nonce),
                    confirmations: [
                        approvedBy(firstOwner),
                        approvedBy(secondOwner),
                    ],
                    ...transaction,
                }),
            );

            return safeTransactionOperationUtils.prepareExecution({
                protocolKit: asKit(kit),
                network,
                safeAddress,
                safeTxHash,
            });
        };

        it('reads a transaction that has its approvals and is the next one', async () => {
            await expect(prepareExecution()).resolves.toMatchObject({
                transaction: { safeTxHash },
                threshold: 2,
                currentNonce: nonce,
            });
        });

        it.each([
            { label: 'executed', transaction: { isExecuted: true } },
            { label: 'waits for its nonce', transaction: { nonce: '9' } },
            {
                label: 'lacks an approval of a current owner',
                transaction: {
                    confirmations: [
                        approvedBy(firstOwner),
                        approvedBy(stranger),
                    ],
                },
            },
        ])('refuses a transaction that $label', async ({ transaction }) => {
            await expect(prepareExecution(transaction)).rejects.toMatchObject({
                reason: 'notExecutable',
            });
        });

        it('refuses a transaction whose fields do not match its hash', async () => {
            const kit = generateProtocolKit({ threshold: 2 });
            kit.getTransactionHash.mockResolvedValue(`0x${'2'.repeat(64)}`);

            await expect(prepareExecution({}, kit)).rejects.toMatchObject({
                reason: 'hashMismatch',
            });
        });
    });

    describe('buildApproveHashRequest', () => {
        it('approves the hash on the Safe without sending value', () => {
            const { to, value, data } =
                safeTransactionOperationUtils.buildApproveHashRequest({
                    safeAddress,
                    safeTxHash,
                });

            expect({ to, value }).toEqual({
                to: safeAddress,
                value: BigInt(0),
            });
            expect(
                decodeFunctionData({
                    abi: parseAbi(['function approveHash(bytes32)']),
                    data,
                }).args,
            ).toEqual([safeTxHash]);
        });
    });

    describe('isHashApproved', () => {
        const generateApproval = (params?: {
            emitter?: string;
            approvedHash?: Hex;
            owner?: string;
        }) => ({
            address: (params?.emitter ?? safeAddress) as Hex,
            topics: [
                toEventSelector('ApproveHash(bytes32,address)'),
                params?.approvedHash ?? safeTxHash,
                pad((params?.owner ?? firstOwner) as Hex),
            ],
            data: '0x' as const,
        });

        it.each([
            {
                receipt: 'the approval of the owner',
                logs: [
                    generateApproval({ owner: secondOwner }),
                    generateApproval(),
                ],
                isApproved: true,
            },
            {
                receipt: 'no event, as after a cancellation in the wallet',
                logs: [],
                isApproved: false,
            },
            {
                receipt: 'the approval of another owner',
                logs: [generateApproval({ owner: secondOwner })],
                isApproved: false,
            },
            {
                receipt: 'the approval of another transaction',
                logs: [
                    generateApproval({
                        approvedHash: `0x${'cd'.repeat(32)}`,
                    }),
                ],
                isApproved: false,
            },
            {
                receipt: 'the event of another contract',
                logs: [generateApproval({ emitter: stranger })],
                isApproved: false,
            },
        ])('is $isApproved for a receipt with $receipt', (params) => {
            const { logs, isApproved } = params;

            expect(
                safeTransactionOperationUtils.isHashApproved({
                    receipt: { logs } as unknown as TransactionReceipt,
                    safeAddress,
                    safeTxHash,
                    owner: firstOwner,
                }),
            ).toBe(isApproved);
        });
    });

    describe('sign', () => {
        const sign = () =>
            safeTransactionOperationUtils.sign({
                protocolKit: asKit(generateProtocolKit()),
                owner: firstOwner,
                safeTransaction: generateSafeTransaction(),
                chainId,
            });

        it('returns the signature of the owner', async () => {
            await expect(sign()).resolves.toBe(senderSignature);
        });

        it('refuses a signature made by an account switched to during the prompt', async () => {
            getOwnerConnectionSpy.mockReturnValue(undefined);

            await expect(sign()).rejects.toMatchObject({
                reason: 'walletRequired',
            });
        });
    });

    describe('submissions', () => {
        const submitted = {
            network,
            safeAddress,
            safeTxHash,
            owner: firstOwner,
            signature: senderSignature,
        };

        const storedWith = (signature: string) =>
            generateSafeMultisigTransaction({
                safeTxHash,
                confirmations: [
                    generateSafeConfirmation({ owner: firstOwner, signature }),
                ],
            });

        it('proposes the signed transaction and lets the backend store it', async () => {
            const safeTransaction = generateSafeTransaction();
            proposeSpy.mockResolvedValue({});

            await expect(
                safeTransactionOperationUtils.propose({
                    ...submitted,
                    safeTransaction,
                }),
            ).resolves.toBe(SafeSignatureSubmission.ACCEPTED);
            expect(proposeSpy).toHaveBeenCalledWith({
                urlParams: { network, address: safeAddress },
                body: {
                    safeTransactionData: safeTransaction.data,
                    safeTxHash,
                    senderAddress: firstOwner,
                    senderSignature,
                    origin: 'Aragon',
                },
            });
            expect(syncSpy).toHaveBeenCalledWith(syncParams);
        });

        it('confirms the transaction, also when the backend cannot store it', async () => {
            confirmSpy.mockResolvedValue({});
            syncSpy.mockRejectedValue(new Error('Sync unavailable'));

            await expect(
                safeTransactionOperationUtils.confirm(submitted),
            ).resolves.toBe(SafeSignatureSubmission.ACCEPTED);
            expect(confirmSpy).toHaveBeenCalledWith({
                urlParams: { network, safeTxHash },
                body: { signature: senderSignature },
            });
            expect(syncSpy).toHaveBeenCalledWith(syncParams);
        });

        it('throws a submission the service refused', async () => {
            const refusal = new SafeServiceError(
                SafeServiceErrorCode.UPSTREAM_ERROR,
                'Refused',
                422,
            );
            confirmSpy.mockRejectedValue(refusal);

            await expect(
                safeTransactionOperationUtils.confirm(submitted),
            ).rejects.toBe(refusal);
            expect(findTransactionSpy).not.toHaveBeenCalled();
            expect(syncSpy).not.toHaveBeenCalled();
        });

        it('accepts a submission without an answer when the service holds the exact signature', async () => {
            confirmSpy.mockRejectedValue(new TypeError('Failed'));
            findTransactionSpy.mockResolvedValue(storedWith(senderSignature));

            await expect(
                safeTransactionOperationUtils.confirm(submitted),
            ).resolves.toBe(SafeSignatureSubmission.ACCEPTED);
            expect(findTransactionSpy).toHaveBeenCalledWith({
                network,
                address: safeAddress,
                safeTxHash,
            });
            expect(syncSpy).toHaveBeenCalledWith(syncParams);
        });

        it.each([
            {
                lookup: 'finds another signature of the owner',
                mock: () =>
                    findTransactionSpy.mockResolvedValue(
                        storedWith(`0x${'5'.repeat(130)}`),
                    ),
            },
            {
                lookup: 'fails',
                mock: () =>
                    findTransactionSpy.mockRejectedValue(new Error('Down')),
            },
        ])(
            'keeps a submission without an answer uncertain when the lookup $lookup',
            async ({ mock }) => {
                confirmSpy.mockRejectedValue(new TypeError('Failed'));
                mock();

                await expect(
                    safeTransactionOperationUtils.confirm(submitted),
                ).resolves.toBe(SafeSignatureSubmission.UNCERTAIN);
                expect(syncSpy).not.toHaveBeenCalled();
            },
        );

        it('settles an uncertain submission once the service holds the signature', async () => {
            findTransactionSpy.mockResolvedValueOnce(undefined);

            await expect(
                safeTransactionOperationUtils.recheckSubmission(submitted),
            ).resolves.toBe(SafeSignatureSubmission.UNCERTAIN);

            findTransactionSpy.mockResolvedValueOnce(
                storedWith(senderSignature),
            );

            await expect(
                safeTransactionOperationUtils.recheckSubmission(submitted),
            ).resolves.toBe(SafeSignatureSubmission.ACCEPTED);
            expect(syncSpy).toHaveBeenCalledTimes(1);
        });

        describe('waitForSubmission', () => {
            beforeEach(() => jest.useFakeTimers());

            afterEach(() => jest.useRealTimers());

            it('keeps checking, also after a failed check, until the service holds the signature', async () => {
                findTransactionSpy
                    .mockResolvedValueOnce(undefined)
                    .mockRejectedValueOnce(new Error('Down'))
                    .mockResolvedValue(storedWith(senderSignature));
                const submission =
                    safeTransactionOperationUtils.waitForSubmission(submitted);

                await jest.advanceTimersByTimeAsync(30_000);

                await expect(submission).resolves.toBe(
                    SafeSignatureSubmission.ACCEPTED,
                );
                expect(findTransactionSpy).toHaveBeenCalledTimes(3);
            });

            it('stops after about two minutes', async () => {
                findTransactionSpy.mockResolvedValue(undefined);
                const submission =
                    safeTransactionOperationUtils.waitForSubmission(submitted);

                await jest.advanceTimersByTimeAsync(120_000);

                await expect(submission).resolves.toBe(
                    SafeSignatureSubmission.UNCERTAIN,
                );
            });

            it('accepts any approval of the owner for an onchain one', async () => {
                findTransactionSpy.mockResolvedValue(
                    generateSafeMultisigTransaction({
                        safeTxHash,
                        confirmations: [approvedOnchainBy(firstOwner)],
                    }),
                );
                const { signature: _, ...onchainApproval } = submitted;
                const submission =
                    safeTransactionOperationUtils.waitForSubmission(
                        onchainApproval,
                    );

                await jest.advanceTimersByTimeAsync(10_000);

                await expect(submission).resolves.toBe(
                    SafeSignatureSubmission.ACCEPTED,
                );
            });
        });
    });

    const outerHash = `0x${'cd'.repeat(32)}` as Hex;

    const receiptWith = (event: string) => ({
        status: 'success' as const,
        logs: [
            {
                address: safeAddress,
                topics: [toEventSelector(event), safeTxHash],
                data: pad('0x01'),
            },
        ],
    });
    const successReceipt = receiptWith('ExecutionSuccess(bytes32,uint256)');
    const failureReceipt = receiptWith('ExecutionFailure(bytes32,uint256)');

    describe('execute', () => {
        const execute = (params?: Partial<IExecuteSafeTransactionParams>) =>
            safeTransactionOperationUtils.execute({
                protocolKit: asKit(generateProtocolKit()),
                safeTransaction: generateSafeTransaction(),
                safeTxHash,
                safeAddress,
                network,
                confirmations: [approvedBy(firstOwner)],
                sender: firstOwner,
                assertWallet: () => undefined,
                ...params,
            });

        beforeEach(() => {
            callMock.mockResolvedValue({ data: pad('0x01') });
            sendTransactionMock.mockResolvedValue(outerHash);
            waitForReceiptMock.mockResolvedValue(successReceipt as never);
            getReceiptMock.mockResolvedValue(successReceipt as never);
        });

        /**
         * Whether the Safe accepts the approvals an execution was sent with, at the given nonce and threshold. As in
         * `checkSignatures`: only the first ones by owner address are checked, as many as the threshold. An approval
         * that ends with 1 passes when it is the one of the sender, any other one only over the right hash.
         */
        const isAcceptedBySafe = (
            safeTransaction: EthSafeTransaction,
            sender: string,
            state: { nonce: number; threshold: number },
        ): boolean => {
            const checked = [...safeTransaction.signatures.values()]
                .sort((a, b) => (BigInt(a.signer) < BigInt(b.signer) ? -1 : 1))
                .slice(0, state.threshold);

            return (
                checked.length === state.threshold &&
                checked.every(
                    ({ signer, data }) =>
                        (data.endsWith('01') &&
                            BigInt(signer) === BigInt(sender)) ||
                        state.nonce === nonce,
                )
            );
        };

        describe('approvals it is sent with', () => {
            it.each([
                {
                    case: 'the sender is the only one to approve',
                    threshold: 1,
                    confirmations: [],
                    sender: secondOwner,
                    signers: [secondOwner],
                    hasSigned: true,
                },
                {
                    case: 'the sender gives the last approval and comes first',
                    threshold: 2,
                    confirmations: [approvedBy(secondOwner)],
                    sender: firstOwner,
                    signers: [firstOwner, secondOwner],
                    hasSigned: true,
                },
                {
                    case: 'the sender approved onchain, is needed and comes first',
                    threshold: 2,
                    confirmations: [
                        approvedOnchainBy(firstOwner),
                        approvedBy(secondOwner),
                    ],
                    sender: firstOwner,
                    signers: [firstOwner, secondOwner],
                    hasSigned: true,
                },
                {
                    case: 'the sender gives the last approval after another owner',
                    threshold: 2,
                    confirmations: [approvedBy(firstOwner)],
                    sender: secondOwner,
                    signers: [firstOwner, secondOwner],
                    hasSigned: false,
                },
                {
                    case: 'the sender approved onchain and is not needed',
                    threshold: 2,
                    confirmations: [
                        approvedOnchainBy(firstOwner),
                        approvedBy(secondOwner),
                        approvedOnchainBy(thirdOwner),
                    ],
                    sender: firstOwner,
                    signers: [secondOwner, thirdOwner],
                    hasSigned: false,
                },
                {
                    case: 'the sender signed before',
                    threshold: 1,
                    confirmations: [approvedBy(firstOwner)],
                    sender: firstOwner,
                    signers: [firstOwner],
                    hasSigned: false,
                },
                {
                    case: 'the sender is not an owner',
                    threshold: 2,
                    confirmations: [
                        approvedBy(firstOwner),
                        approvedBy(secondOwner),
                    ],
                    sender: stranger,
                    signers: [firstOwner, secondOwner],
                    hasSigned: false,
                },
            ])(
                'cannot run at another nonce when $case',
                async ({
                    threshold,
                    confirmations,
                    sender,
                    signers,
                    hasSigned,
                }) => {
                    const kit = generateProtocolKit({ threshold, sender });
                    const safeTransaction = generateSafeTransaction();

                    await expect(
                        execute({
                            protocolKit: asKit(kit),
                            safeTransaction,
                            confirmations,
                            sender,
                        }),
                    ).resolves.toMatchObject({
                        result: SafeExecutionResult.EXECUTED,
                    });

                    expect(kit.signTypedData).toHaveBeenCalledTimes(
                        hasSigned ? 1 : 0,
                    );
                    expect(
                        [...safeTransaction.signatures.values()]
                            .map(({ signer }) => signer)
                            .sort(),
                    ).toEqual(signers);
                    expect(
                        isAcceptedBySafe(safeTransaction, sender, {
                            nonce,
                            threshold,
                        }),
                    ).toBeTruthy();

                    // The next nonce is where it lands when another transaction is mined first (wrong nonce), and when
                    // it is sent twice (double run). A threshold of 1 is one lowered after sending.
                    for (const minedThreshold of [threshold, 1]) {
                        expect(
                            isAcceptedBySafe(safeTransaction, sender, {
                                nonce: nonce + 1,
                                threshold: minedThreshold,
                            }),
                        ).toBeFalsy();
                    }
                },
            );

            it('refuses a contract wallet that would have to sign first', async () => {
                getBytecodeMock.mockResolvedValue('0x60');
                const kit = generateProtocolKit();

                await expect(
                    execute({ protocolKit: asKit(kit), confirmations: [] }),
                ).resolves.toEqual({
                    result: SafeExecutionResult.CONTRACT_WALLET_UNSUPPORTED,
                });
                expect(kit.signTypedData).not.toHaveBeenCalled();
                expect(sendTransactionMock).not.toHaveBeenCalled();
            });

            it('does not send when the wallet switched to another account while signing', async () => {
                const walletError = new Error('wallet changed');
                const kit = generateProtocolKit();

                await expect(
                    execute({
                        protocolKit: asKit(kit),
                        confirmations: [],
                        assertWallet: () => {
                            throw walletError;
                        },
                    }),
                ).rejects.toBe(walletError);
                expect(callMock).not.toHaveBeenCalled();
                expect(sendTransactionMock).not.toHaveBeenCalled();
            });

            it.each([
                {
                    case: 'the approvals come from former owners',
                    owners: [secondOwner, thirdOwner],
                    threshold: 1,
                    sender: stranger,
                },
                {
                    case: 'more than the approval of the sender is missing',
                    owners: [firstOwner, secondOwner, thirdOwner],
                    threshold: 3,
                    sender: secondOwner,
                },
                {
                    case: 'the sender has already approved',
                    owners: [firstOwner, secondOwner, thirdOwner],
                    threshold: 2,
                    sender: firstOwner,
                },
                {
                    case: 'the last approval is missing and the sender is not an owner',
                    owners: [firstOwner, secondOwner, thirdOwner],
                    threshold: 2,
                    sender: stranger,
                },
            ])(
                'refuses to send when $case',
                async ({ owners, threshold, sender }) => {
                    await expect(
                        execute({
                            protocolKit: asKit(
                                generateProtocolKit({ owners, threshold }),
                            ),
                            confirmations: [approvedBy(firstOwner)],
                            sender,
                        }),
                    ).resolves.toEqual({
                        result: SafeExecutionResult.AUTHORITY_CHANGED,
                    });
                    expect(sendTransactionMock).not.toHaveBeenCalled();
                },
            );
        });

        it('sends the execution to the Safe on its chain', async () => {
            await expect(execute()).resolves.toEqual({
                result: SafeExecutionResult.EXECUTED,
                hash: outerHash,
                outcome: SafeExecutionOutcome.EXECUTION_SUCCESS,
            });
            expect(sendTransactionMock).toHaveBeenCalledWith(wagmiConfig, {
                chainId,
                to: safeAddress,
                data: '0xdeadbeef',
                value: BigInt(0),
            });
        });

        it('refuses a transaction whose nonce is used, whatever the simulation says', async () => {
            const kit = generateProtocolKit({ currentNonce: nonce + 1 });
            callMock.mockRejectedValue(new Error('GS026'));

            await expect(execute({ protocolKit: asKit(kit) })).resolves.toEqual(
                { result: SafeExecutionResult.NONCE_CHANGED },
            );
            expect(sendTransactionMock).not.toHaveBeenCalled();
        });

        it('refuses a transaction whose nonce is used while the sender signs', async () => {
            const kit = generateProtocolKit();
            const { signTypedData } = kit;
            const signature = await signTypedData();
            signTypedData.mockImplementation(() => {
                kit.getNonce.mockResolvedValue(nonce + 1);

                return Promise.resolve(signature);
            });

            await expect(
                execute({ protocolKit: asKit(kit), confirmations: [] }),
            ).resolves.toEqual({ result: SafeExecutionResult.NONCE_CHANGED });
            expect(sendTransactionMock).not.toHaveBeenCalled();
        });

        it('simulates exactly what it sends, from the same sender', async () => {
            await execute({ sender: stranger });

            expect(callMock).toHaveBeenCalledWith(wagmiConfig, {
                chainId,
                account: stranger,
                to: safeAddress,
                data: '0xdeadbeef',
            });
        });

        it.each([
            {
                simulation: 'reverts',
                simulate: () => Promise.reject(new Error('GS026')),
            },
            {
                simulation: 'reports a failed call',
                simulate: () => Promise.resolve({ data: pad('0x00') }),
            },
            {
                simulation: 'returns nothing',
                simulate: () => Promise.resolve({ data: undefined }),
            },
        ])(
            'does not send when the simulation $simulation',
            async ({ simulate }) => {
                callMock.mockImplementation(simulate);

                await expect(execute()).resolves.toEqual({
                    result: SafeExecutionResult.REJECTED,
                });
                expect(sendTransactionMock).not.toHaveBeenCalled();
            },
        );

        it('does not send when the wallet is no longer the sender', async () => {
            const walletError = new Error('wallet changed');

            await expect(
                execute({
                    assertWallet: () => {
                        throw walletError;
                    },
                }),
            ).rejects.toBe(walletError);
            expect(sendTransactionMock).not.toHaveBeenCalled();
        });

        it('distinguishes an executed transaction whose effect never landed', async () => {
            await expect(
                execute({ verifyEffect: () => false }),
            ).resolves.toEqual({
                result: SafeExecutionResult.EFFECT_MISSING,
                hash: outerHash,
                outcome: SafeExecutionOutcome.EXECUTION_SUCCESS,
            });
            // The backend indexes the execution itself.
            expect(syncSpy).not.toHaveBeenCalled();
        });

        it('does not ask whether an effect landed when the Safe transaction itself failed', async () => {
            waitForReceiptMock.mockResolvedValue(failureReceipt as never);
            const verifyEffect = jest.fn().mockReturnValue(true);

            await expect(execute({ verifyEffect })).resolves.toEqual({
                result: SafeExecutionResult.FAILED,
                hash: outerHash,
                outcome: SafeExecutionOutcome.EXECUTION_FAILURE,
            });
            expect(verifyEffect).not.toHaveBeenCalled();
        });

        it('retains a broadcast hash when its receipt cannot be read', async () => {
            const receiptError = new Error('receipt unavailable');
            waitForReceiptMock.mockRejectedValue(new Error('receipt timeout'));
            getReceiptMock.mockRejectedValue(receiptError);
            const onSubmitted = jest.fn();

            const error = await execute({ onSubmitted }).catch(
                (caught: unknown) => caught,
            );

            expect(error).toBeInstanceOf(SafeExecutionPendingError);
            expect(error).toMatchObject({
                hash: outerHash,
                cause: receiptError,
            });
            expect(onSubmitted).toHaveBeenCalledWith(outerHash);
        });

        it('keeps following the execution when recovery registration throws', async () => {
            await expect(
                execute({
                    onSubmitted: () => {
                        throw new Error('registration failed');
                    },
                }),
            ).resolves.toMatchObject({
                result: SafeExecutionResult.EXECUTED,
                hash: outerHash,
            });
        });

        it('tracks a replacement hash through the submission callback', async () => {
            const replacementHash = `0x${'ef'.repeat(32)}` as Hex;
            const replacementReceipt = {
                ...successReceipt,
                transactionHash: replacementHash,
            };
            waitForReceiptMock.mockImplementation((_config, params) => {
                params.onReplaced?.({
                    transactionReceipt: replacementReceipt,
                } as never);
                return Promise.resolve(replacementReceipt as never);
            });
            const onSubmitted = jest.fn();

            await expect(execute({ onSubmitted })).resolves.toMatchObject({
                result: SafeExecutionResult.EXECUTED,
                hash: replacementHash,
            });
            expect(onSubmitted.mock.calls).toEqual([
                [outerHash],
                [replacementHash],
            ]);
        });

        it('classifies a reverted receipt after the waiter reports failure', async () => {
            waitForReceiptMock.mockRejectedValue(
                new Error('transaction reverted'),
            );
            getReceiptMock.mockResolvedValue({
                status: 'reverted',
                logs: [],
            } as never);

            await expect(execute()).resolves.toEqual({
                result: SafeExecutionResult.FAILED,
                hash: outerHash,
                outcome: SafeExecutionOutcome.OUTER_REVERT,
            });
            expect(syncSpy).not.toHaveBeenCalled();
        });

        it('carries the broadcast hash when effect verification throws', async () => {
            const cause = new Error('effect lookup failed');

            await expect(
                execute({
                    verifyEffect: () => {
                        throw cause;
                    },
                }),
            ).rejects.toMatchObject({ hash: outerHash, cause });
        });

        it.each([
            {
                failure: 'a lost connection',
                error: new Error('RPC transport lost'),
            },
            {
                failure: 'an error that only reads like a rejection',
                error: new Error('User rejected the request'),
            },
        ])(
            'reports $failure on sending as submission uncertainty',
            async ({ error }) => {
                sendTransactionMock.mockRejectedValue(error);

                const caught = await execute().catch(
                    (reason: unknown) => reason,
                );

                expect(caught).toBeInstanceOf(SafeExecutionSubmissionError);
                expect(caught).toMatchObject({ cause: error });
                expect(waitForReceiptMock).not.toHaveBeenCalled();
            },
        );

        it.each([
            {
                failure: 'insufficient funds',
                error: new Error('send failed', {
                    cause: new InsufficientFundsError(),
                }),
            },
            {
                failure: 'a disconnected wallet',
                error: Object.assign(new Error('connector unavailable'), {
                    name: 'ConnectorNotConnectedError',
                }),
            },
            {
                failure: 'a wallet rejection by its code',
                error: Object.assign(new Error('Rejected'), { code: 4001 }),
            },
            {
                failure: 'a wrapped wallet rejection',
                error: new Error('send failed', {
                    cause: new UserRejectedRequestError(new Error('refused')),
                }),
            },
        ])('keeps $failure retryable', async ({ error }) => {
            sendTransactionMock.mockRejectedValue(error);

            await expect(execute()).rejects.toBe(error);
            expect(waitForReceiptMock).not.toHaveBeenCalled();
        });
    });

    describe('resume', () => {
        const resume = (verifyEffect?: () => boolean) =>
            safeTransactionOperationUtils.resume({
                hash: outerHash,
                safeTxHash,
                safeAddress,
                network,
                verifyEffect,
            });

        it('reports the outcome of an execution sent before without sending again', async () => {
            getReceiptMock.mockResolvedValue(successReceipt as never);
            const verifyEffect = jest.fn().mockReturnValue(true);

            await expect(resume(verifyEffect)).resolves.toEqual({
                result: SafeExecutionResult.EXECUTED,
                hash: outerHash,
                outcome: SafeExecutionOutcome.EXECUTION_SUCCESS,
            });
            expect(verifyEffect).toHaveBeenCalledTimes(1);
            expect(sendTransactionMock).not.toHaveBeenCalled();
            expect(syncSpy).not.toHaveBeenCalled();
        });

        it('reports a receipt without the event of the Safe as unmatched', async () => {
            getReceiptMock.mockResolvedValue({
                status: 'success',
                logs: [],
            } as never);

            await expect(resume()).resolves.toEqual({
                result: SafeExecutionResult.FAILED,
                hash: outerHash,
                outcome: SafeExecutionOutcome.UNMATCHED,
            });
            expect(syncSpy).not.toHaveBeenCalled();
        });

        it('keeps the execution pending while its receipt cannot be read', async () => {
            const cause = new Error('receipt unavailable');
            getReceiptMock.mockRejectedValue(cause);

            await expect(resume()).rejects.toMatchObject({
                name: 'SafeExecutionPendingError',
                hash: outerHash,
                cause,
            });
        });
    });
});
