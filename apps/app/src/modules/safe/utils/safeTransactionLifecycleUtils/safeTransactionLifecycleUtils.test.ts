import { calculateSafeTransactionHash } from '@safe-global/protocol-kit';
import { zeroAddress } from 'viem';
import type { ISafeConfirmation } from '@/shared/api/safeService';
import {
    generateSafeConfirmation,
    generateSafeTransaction,
} from '@/shared/testUtils';
import {
    type ISafeLifecycleActions,
    type ISafeLifecycleParams,
    type ISafeLifecycleWallet,
    SafeActionBlockedReason,
    SafeCancellation,
    SafeLifecycleState,
} from '../../types';
import { safeTransactionLifecycleUtils } from './safeTransactionLifecycleUtils';

// Cases name the edge (E1 to E27) of the `safe-tx-lifecycle` spec they cover, where there is one.
describe('safeTransactionLifecycle utils', () => {
    const chainId = 11_155_111;
    const safeAddress = '0x5afe000000000000000000000000000000000001';

    // In ascending order, the order in which the Safe checks approvals.
    const alice = '0x000000000000000000000000000000000000000A';
    const bob = '0x000000000000000000000000000000000000000b';
    const carol = '0x000000000000000000000000000000000000000C';
    const stranger = '0x00000000000000000000000000000000000000dD';

    const transactionHash = `0x${'a1'.repeat(32)}`;
    const otherHash = `0x${'b2'.repeat(32)}`;

    const getRejectionHash = (nonce: string) =>
        calculateSafeTransactionHash(
            safeAddress,
            {
                to: safeAddress,
                value: '0',
                data: '0x',
                operation: 0,
                safeTxGas: '0',
                baseGas: '0',
                gasPrice: '0',
                gasToken: zeroAddress,
                refundReceiver: zeroAddress,
                nonce: Number(nonce),
            },
            '1.4.1',
            BigInt(chainId),
        );

    const signedBy = (owner: string) =>
        generateSafeConfirmation({
            owner,
            signature: `0x${'11'.repeat(64)}1b`,
            signatureType: 'EOA',
        });

    const approvedOnchainBy = (owner: string) =>
        generateSafeConfirmation({
            owner,
            signature: `0x${owner.slice(2).padStart(64, '0')}${'0'.repeat(64)}01`,
            signatureType: 'APPROVED_HASH',
        });

    const contractSignedBy = (owner: string) =>
        generateSafeConfirmation({
            owner,
            signature: `0x${'11'.repeat(97)}01`,
            signatureType: 'CONTRACT_SIGNATURE',
        });

    const account = (address: string): ISafeLifecycleWallet => ({
        address,
        isContractWallet: false,
    });

    const contractWallet = (address: string): ISafeLifecycleWallet => ({
        address,
        isContractWallet: true,
    });

    const buildSafe = (
        safe?: Partial<ISafeLifecycleParams['safe']>,
    ): ISafeLifecycleParams['safe'] => ({
        address: safeAddress,
        chainId,
        nonce: '5',
        threshold: 2,
        owners: [alice, bob, carol],
        ...safe,
    });

    const buildTransaction = (
        transaction?: Partial<ISafeLifecycleParams['transaction']>,
    ) =>
        generateSafeTransaction({
            safeTxHash: transactionHash,
            nonce: '5',
            ...transaction,
        });

    const buildRejection = (
        confirmations = [signedBy(carol)],
        nonce = '5',
    ) => ({ safeTxHash: getRejectionHash(nonce), nonce, confirmations });

    const getLifecycle = (params?: Partial<ISafeLifecycleParams>) =>
        safeTransactionLifecycleUtils.getLifecycle({
            transaction: buildTransaction(),
            safe: buildSafe(),
            competitors: [],
            wallet: account(alice),
            hasPendingExecution: false,
            ...params,
        });

    const getReason = (
        action: keyof ISafeLifecycleActions,
        params?: Partial<ISafeLifecycleParams>,
    ) => getLifecycle(params).actions[action].blockedReason;

    describe('state', () => {
        it.each<{
            label: string;
            params: Partial<ISafeLifecycleParams>;
            state: SafeLifecycleState;
        }>([
            {
                label: 'one approval of two (E3)',
                params: {
                    transaction: buildTransaction({
                        confirmations: [signedBy(alice)],
                    }),
                },
                state: SafeLifecycleState.AWAITING_CONFIRMATIONS,
            },
            {
                label: 'the last approval given, one of them on-chain (E10)',
                params: {
                    transaction: buildTransaction({
                        confirmations: [
                            signedBy(alice),
                            approvedOnchainBy(bob),
                        ],
                    }),
                },
                state: SafeLifecycleState.AWAITING_EXECUTION,
            },
            {
                label: 'enough approvals behind an earlier nonce',
                params: {
                    transaction: buildTransaction({
                        nonce: '6',
                        confirmations: [signedBy(alice), signedBy(bob)],
                    }),
                },
                state: SafeLifecycleState.AWAITING_EXECUTION,
            },
            {
                label: 'an approver who is no longer an owner (E13)',
                params: {
                    transaction: buildTransaction({
                        confirmations: [signedBy(alice), signedBy(stranger)],
                    }),
                },
                state: SafeLifecycleState.AWAITING_CONFIRMATIONS,
            },
            {
                label: 'a threshold lowered after the approvals (E14)',
                params: {
                    safe: buildSafe({ threshold: 1 }),
                    transaction: buildTransaction({
                        confirmations: [signedBy(alice)],
                    }),
                },
                state: SafeLifecycleState.AWAITING_EXECUTION,
            },
            {
                label: 'an execution sent from this browser (E15)',
                params: { hasPendingExecution: true },
                state: SafeLifecycleState.EXECUTION_PENDING,
            },
            {
                label: 'a successful execution (E17)',
                params: {
                    transaction: buildTransaction({
                        isExecuted: true,
                        isSuccessful: true,
                    }),
                },
                state: SafeLifecycleState.SUCCESS,
            },
            {
                label: 'an execution whose calls failed',
                params: {
                    transaction: buildTransaction({
                        isExecuted: true,
                        isSuccessful: false,
                    }),
                },
                state: SafeLifecycleState.FAILED,
            },
            {
                label: 'an execution whose result is not reported yet',
                params: {
                    transaction: buildTransaction({ isExecuted: true }),
                },
                state: SafeLifecycleState.OUTCOME_UNKNOWN,
            },
            {
                label: 'a used nonce, not known by what',
                params: { safe: buildSafe({ nonce: '6' }) },
                state: SafeLifecycleState.OUTCOME_UNKNOWN,
            },
            {
                label: 'a used nonce while an execution was still pending',
                params: {
                    safe: buildSafe({ nonce: '6' }),
                    hasPendingExecution: true,
                },
                state: SafeLifecycleState.OUTCOME_UNKNOWN,
            },
            {
                label: 'its own execution that the queue does not show yet',
                params: { nonceUsedBy: transactionHash.toUpperCase() },
                state: SafeLifecycleState.OUTCOME_UNKNOWN,
            },
        ])('is $state for $label', ({ params, state }) => {
            const lifecycle = getLifecycle(params);

            expect(lifecycle.state).toEqual(state);
            expect(lifecycle.cancellation).toBeUndefined();
        });

        it.each([
            {
                cancellation: SafeCancellation.REJECTED,
                nonceUsedBy: getRejectionHash('5'),
            },
            {
                cancellation: SafeCancellation.REPLACED,
                nonceUsedBy: otherHash,
            },
        ])(
            'is CANCELLED and $cancellation according to what used the nonce',
            ({ cancellation, nonceUsedBy }) => {
                const lifecycle = getLifecycle({
                    safe: buildSafe({ nonce: '6' }),
                    nonceUsedBy,
                });

                expect(lifecycle.state).toEqual(SafeLifecycleState.CANCELLED);
                expect(lifecycle.cancellation).toEqual(cancellation);
            },
        );
    });

    describe('approvals and slot', () => {
        it('counts the missing approvals and tells whether the wallet approved', () => {
            const transaction = buildTransaction({
                confirmations: [signedBy(bob)],
            });

            expect(getLifecycle({ transaction }).approvals).toEqual({
                confirmations: transaction.confirmations,
                missingCount: 1,
                hasWalletApproved: false,
            });
            expect(
                getLifecycle({ transaction, wallet: account(bob) }).approvals
                    .hasWalletApproved,
            ).toBeTruthy();
        });

        it('misses no approval past the threshold', () => {
            const transaction = buildTransaction({
                confirmations: [alice, bob, carol].map(signedBy),
            });

            expect(
                getLifecycle({ transaction }).approvals.missingCount,
            ).toEqual(0);
        });

        it('finds the rejection among the competitors', () => {
            const rejection = buildRejection();
            const replacement = {
                safeTxHash: otherHash,
                nonce: '5',
                confirmations: [],
            };

            expect(
                getLifecycle({ competitors: [replacement, rejection] }).slot,
            ).toEqual({
                isNonceUsed: false,
                isNext: true,
                rejection,
            });
            expect(getLifecycle({ competitors: [replacement] }).slot).toEqual({
                isNonceUsed: false,
                isNext: true,
                rejection: undefined,
            });
        });
    });

    describe('actions', () => {
        // Facts with which an owner can take each action.
        const available: Array<{
            action: keyof ISafeLifecycleActions;
            confirmations: ISafeConfirmation[];
        }> = [
            { action: 'approve', confirmations: [] },
            {
                action: 'execute',
                confirmations: [signedBy(bob), signedBy(carol)],
            },
            { action: 'approveAndExecute', confirmations: [signedBy(bob)] },
            { action: 'reject', confirmations: [] },
            { action: 'rejectAndExecute', confirmations: [] },
        ];

        it.each(available)(
            'blocks $action without a wallet and once the nonce is used',
            ({ action, confirmations }) => {
                const params = {
                    transaction: buildTransaction({ confirmations }),
                    competitors: [buildRejection()],
                };

                expect(getReason(action, params)).toBeUndefined();
                expect(
                    getReason(action, { ...params, wallet: undefined }),
                ).toEqual(SafeActionBlockedReason.WALLET_REQUIRED);
                expect(
                    getReason(action, {
                        ...params,
                        safe: buildSafe({ nonce: '6' }),
                    }),
                ).toEqual(SafeActionBlockedReason.NONCE_USED);
            },
        );

        it.each(available)(
            'lets only an owner take $action, except to execute approvals already given',
            ({ action, confirmations }) =>
                expect(
                    getReason(action, {
                        transaction: buildTransaction({ confirmations }),
                        competitors: [buildRejection()],
                        wallet: account(stranger),
                    }),
                ).toEqual(
                    action === 'execute'
                        ? undefined
                        : SafeActionBlockedReason.NOT_OWNER,
                ),
        );

        it('names what blocks an action for everyone before asking for a wallet', () => {
            const wallet = undefined;

            expect(
                getReason('execute', {
                    wallet,
                    transaction: buildTransaction({
                        nonce: '6',
                        confirmations: [signedBy(bob), signedBy(carol)],
                    }),
                }),
            ).toEqual(SafeActionBlockedReason.WAITING_FOR_NONCE);
            expect(getReason('approveAndExecute', { wallet })).toEqual(
                SafeActionBlockedReason.BELOW_THRESHOLD,
            );
            expect(
                getReason('reject', {
                    wallet,
                    transaction: buildTransaction(buildRejection([])),
                }),
            ).toEqual(SafeActionBlockedReason.IS_REJECTION);
        });

        it.each<{ action: keyof ISafeLifecycleActions; approvers: string[] }>([
            { action: 'execute', approvers: [bob, carol] },
            { action: 'approveAndExecute', approvers: [bob] },
            { action: 'rejectAndExecute', approvers: [] },
        ])(
            'blocks $action while an execution is pending or an earlier nonce is waiting',
            ({ action, approvers }) => {
                const confirmations = approvers.map(signedBy);

                expect(
                    getReason(action, {
                        transaction: buildTransaction({ confirmations }),
                        competitors: [buildRejection()],
                    }),
                ).toBeUndefined();
                expect(
                    getReason(action, {
                        transaction: buildTransaction({ confirmations }),
                        competitors: [buildRejection()],
                        hasPendingExecution: true,
                    }),
                ).toEqual(SafeActionBlockedReason.EXECUTION_PENDING);
                expect(
                    getReason(action, {
                        transaction: buildTransaction({
                            confirmations,
                            nonce: '6',
                        }),
                        competitors: [buildRejection(undefined, '6')],
                    }),
                ).toEqual(SafeActionBlockedReason.WAITING_FOR_NONCE);
            },
        );

        it('lets an owner approve and reject behind an earlier nonce, past the threshold and during an execution (E12)', () => {
            const { approve, reject } = getLifecycle({
                transaction: buildTransaction({
                    nonce: '6',
                    confirmations: [signedBy(bob), signedBy(carol)],
                }),
                hasPendingExecution: true,
            }).actions;

            expect(approve.blockedReason).toBeUndefined();
            expect(reject.blockedReason).toBeUndefined();
        });

        it.each<{
            approvers: string[];
            execute?: SafeActionBlockedReason;
            approveAndExecute?: SafeActionBlockedReason;
        }>([
            {
                approvers: [],
                execute: SafeActionBlockedReason.BELOW_THRESHOLD,
                approveAndExecute: SafeActionBlockedReason.BELOW_THRESHOLD,
            },
            {
                approvers: [bob],
                execute: SafeActionBlockedReason.BELOW_THRESHOLD,
            },
            {
                approvers: [alice],
                execute: SafeActionBlockedReason.BELOW_THRESHOLD,
                approveAndExecute: SafeActionBlockedReason.ALREADY_APPROVED,
            },
            {
                approvers: [bob, carol],
                approveAndExecute: SafeActionBlockedReason.THRESHOLD_REACHED,
            },
        ])(
            'offers execute or approveAndExecute by the approvals of $approvers (E15, E16)',
            ({ approvers, execute, approveAndExecute }) => {
                const { actions } = getLifecycle({
                    transaction: buildTransaction({
                        confirmations: approvers.map(signedBy),
                    }),
                });

                expect(actions.execute.blockedReason).toEqual(execute);
                expect(actions.approveAndExecute.blockedReason).toEqual(
                    approveAndExecute,
                );
            },
        );

        it('blocks a second approval of the same owner', () => {
            expect(
                getReason('approve', {
                    transaction: buildTransaction({
                        confirmations: [signedBy(alice)],
                    }),
                }),
            ).toEqual(SafeActionBlockedReason.ALREADY_APPROVED);
        });

        it.each<{
            label: string;
            params: Partial<ISafeLifecycleParams>;
            reject?: SafeActionBlockedReason;
            rejectAndExecute?: SafeActionBlockedReason;
        }>([
            {
                label: 'no rejection is queued and one approval is enough',
                params: { safe: buildSafe({ threshold: 1 }) },
            },
            {
                label: 'no rejection is queued and two approvals are needed',
                params: {},
                rejectAndExecute: SafeActionBlockedReason.BELOW_THRESHOLD,
            },
            {
                label: 'the queued rejection is one approval short',
                params: { competitors: [buildRejection()] },
            },
            {
                label: 'the queued rejection has enough approvals',
                params: {
                    competitors: [
                        buildRejection([signedBy(bob), signedBy(carol)]),
                    ],
                },
                rejectAndExecute: SafeActionBlockedReason.THRESHOLD_REACHED,
            },
            {
                label: 'the owner has approved the queued rejection',
                params: { competitors: [buildRejection([signedBy(alice)])] },
                reject: SafeActionBlockedReason.ALREADY_APPROVED,
                rejectAndExecute: SafeActionBlockedReason.ALREADY_APPROVED,
            },
            {
                label: 'the competitors are not known',
                params: {
                    safe: buildSafe({ threshold: 1 }),
                    competitors: undefined,
                },
                reject: SafeActionBlockedReason.QUEUE_UNKNOWN,
                rejectAndExecute: SafeActionBlockedReason.QUEUE_UNKNOWN,
            },
            {
                label: 'the transaction is itself a rejection',
                params: { transaction: buildTransaction(buildRejection([])) },
                reject: SafeActionBlockedReason.IS_REJECTION,
                rejectAndExecute: SafeActionBlockedReason.IS_REJECTION,
            },
        ])(
            'offers reject and rejectAndExecute when $label',
            ({ params, reject, rejectAndExecute }) => {
                const { actions } = getLifecycle(params);

                expect(actions.reject.blockedReason).toEqual(reject);
                expect(actions.rejectAndExecute.blockedReason).toEqual(
                    rejectAndExecute,
                );
            },
        );
    });

    // Without the signature, an execution can run at a wrong nonce or twice: the Safe does not check the hash for the
    // approval of the sender. See `isSignatureRequired`.
    describe('signature before executing', () => {
        it.each([
            {
                label: 'the sender is the only approval of a Safe with a threshold of 1',
                threshold: 1,
                confirmations: [],
                sender: alice,
                required: true,
            },
            {
                label: 'the sender comes first, as the threshold can be lowered to 1 before the execution is mined',
                threshold: 2,
                confirmations: [signedBy(bob)],
                sender: alice,
                required: true,
            },
            {
                label: 'another owner comes first',
                threshold: 2,
                confirmations: [signedBy(alice)],
                sender: bob,
                required: false,
            },
            {
                label: 'another owner who approved on-chain comes first',
                threshold: 2,
                confirmations: [approvedOnchainBy(alice)],
                sender: bob,
                required: false,
            },
            {
                label: 'the other approvals reach the threshold',
                threshold: 2,
                confirmations: [signedBy(bob), signedBy(carol)],
                sender: alice,
                required: false,
            },
            {
                label: 'the sender has signed',
                threshold: 2,
                confirmations: [signedBy(alice), signedBy(bob)],
                sender: alice,
                required: false,
            },
            {
                label: 'the sender gave a contract signature elsewhere',
                threshold: 1,
                confirmations: [contractSignedBy(alice)],
                sender: alice,
                required: false,
            },
            {
                label: 'the sender only approved on-chain',
                threshold: 1,
                confirmations: [approvedOnchainBy(alice)],
                sender: alice,
                required: true,
            },
        ])(
            'is $required when $label',
            ({ threshold, confirmations, sender, required }) => {
                const params = {
                    safe: buildSafe({ threshold }),
                    transaction: buildTransaction({ confirmations }),
                };
                const action =
                    confirmations.length < threshold
                        ? 'approveAndExecute'
                        : 'execute';

                expect(
                    getLifecycle({ ...params, wallet: account(sender) })
                        .actions[action],
                ).toEqual({
                    blockedReason: undefined,
                    requiresSignature: required,
                });
                // A contract wallet cannot give that signature yet.
                expect(
                    getReason(action, {
                        ...params,
                        wallet: contractWallet(sender),
                    }),
                ).toEqual(
                    required
                        ? SafeActionBlockedReason.CONTRACT_WALLET_UNSUPPORTED
                        : undefined,
                );
            },
        );

        it('depends on the approvals of the rejection when rejecting', () => {
            const params = {
                transaction: buildTransaction({
                    confirmations: [signedBy(alice)],
                }),
                wallet: account(bob),
            };

            expect(
                getLifecycle({ ...params, competitors: [buildRejection()] })
                    .actions.rejectAndExecute.requiresSignature,
            ).toBeTruthy();
            expect(
                getLifecycle({
                    ...params,
                    competitors: [buildRejection([signedBy(alice)])],
                }).actions.rejectAndExecute.requiresSignature,
            ).toBeFalsy();
        });
    });

    describe('contract wallets', () => {
        it('can approve, and reject only with a queued rejection (E10)', () => {
            const wallet = contractWallet(alice);

            expect(getReason('approve', { wallet })).toBeUndefined();
            expect(getReason('reject', { wallet })).toEqual(
                SafeActionBlockedReason.CONTRACT_WALLET_UNSUPPORTED,
            );
            expect(
                getReason('reject', {
                    wallet,
                    competitors: [buildRejection()],
                }),
            ).toBeUndefined();
        });
    });

    describe('getDraftActions', () => {
        const getDraftActions = (
            params?: Partial<
                Parameters<
                    typeof safeTransactionLifecycleUtils.getDraftActions
                >[0]
            >,
        ) =>
            safeTransactionLifecycleUtils.getDraftActions({
                safe: buildSafe({ threshold: 1 }),
                isCurrentNonceFree: true,
                wallet: account(alice),
                ...params,
            });

        it('offers both actions on a free current nonce with a threshold of 1, and signs before executing (E8)', () => {
            expect(getDraftActions()).toEqual({
                create: { blockedReason: undefined },
                createAndExecute: {
                    blockedReason: undefined,
                    requiresSignature: true,
                },
            });
        });

        it.each([
            {
                params: { isCurrentNonceFree: false },
                reason: SafeActionBlockedReason.WAITING_FOR_NONCE,
            },
            {
                params: { safe: buildSafe({ threshold: 2 }) },
                reason: SafeActionBlockedReason.BELOW_THRESHOLD,
            },
        ])('offers only create for $reason', ({ params, reason }) => {
            const actions = getDraftActions(params);

            expect(actions.create.blockedReason).toBeUndefined();
            expect(actions.createAndExecute.blockedReason).toEqual(reason);
        });

        it.each([
            {
                wallet: undefined,
                reason: SafeActionBlockedReason.WALLET_REQUIRED,
            },
            {
                wallet: account(stranger),
                reason: SafeActionBlockedReason.NOT_OWNER,
            },
            {
                wallet: contractWallet(alice),
                reason: SafeActionBlockedReason.CONTRACT_WALLET_UNSUPPORTED,
            },
        ])('blocks both actions for $reason', ({ wallet, reason }) => {
            const actions = getDraftActions({ wallet });

            expect(actions.create.blockedReason).toEqual(reason);
            expect(actions.createAndExecute.blockedReason).toEqual(reason);
        });
    });
});
