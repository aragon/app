import { addressUtils } from '@aragon/gov-ui-kit';
import type { ISafeConfirmation } from '@/shared/api/safeService';
import {
    type ISafeAction,
    type ISafeDraftActions,
    type ISafeDraftActionsParams,
    type ISafeExecuteAction,
    type ISafeLifecycle,
    type ISafeLifecycleActions,
    type ISafeLifecycleApprovals,
    type ISafeLifecycleParams,
    type ISafeLifecycleSafe,
    type ISafeLifecycleSlot,
    type ISafeLifecycleWallet,
    type ISafeSignatureRequiredParams,
    type ISafeTiedConfirmationsParams,
    SafeActionBlockedReason,
    SafeCancellation,
    SafeLifecycleState,
} from '../../types';
import { safeTransactionUtils } from '../safeTransactionUtils';

type SafeAuthority = Pick<ISafeLifecycleSafe, 'owners' | 'threshold'>;

type SafeActionChecks = Partial<Record<SafeActionBlockedReason, boolean>>;

/**
 * Rules that tell the state of a Safe transaction and what the connected wallet can do with it. They only calculate
 * from the facts given, so every card, list and dialog reaches the same answer.
 *
 * Decisions behind the rules: `docs/projectDocs/safeTransactionLifecycle.md`.
 */
class SafeTransactionLifecycleUtils {
    /**
     * Lifecycle of a proposed transaction.
     */
    getLifecycle = (params: ISafeLifecycleParams): ISafeLifecycle => {
        const { transaction, safe, wallet } = params;

        const approvals = this.getApprovals(
            transaction.confirmations,
            safe,
            wallet,
        );
        const slot = this.getSlot(params);

        return {
            state: this.getState(params, approvals),
            cancellation: this.getCancellation(params),
            slot,
            approvals,
            actions: this.getActions(params, approvals, slot),
        };
    };

    /**
     * Actions on a transaction that is not proposed yet.
     */
    getDraftActions = (params: ISafeDraftActionsParams): ISafeDraftActions => {
        const { safe, isCurrentNonceFree, wallet } = params;

        const walletChecks = this.getWalletChecks(safe, wallet);

        return {
            // A proposal needs a signature, which a contract wallet cannot give yet.
            create: this.getAction({
                ...walletChecks,
                CONTRACT_WALLET_UNSUPPORTED: wallet?.isContractWallet,
            }),
            createAndExecute: this.getExecuteAction(
                {
                    ...walletChecks,
                    WAITING_FOR_NONCE: !isCurrentNonceFree,
                    BELOW_THRESHOLD: safe.threshold > 1,
                },
                [],
                safe,
                wallet,
            ),
        };
    };

    /**
     * Whether the sender has to sign the hash before executing. This is not a redundant prompt: do not remove it.
     *
     * `execTransaction` takes no nonce. The Safe hashes the transaction with its current nonce, and only the approvals
     * over that hash tie the execution to the nonce it was made for. The approval of an owner who sends the execution
     * is accepted without checking the hash, also after an `approveHash`. The Safe checks the first approvals by owner
     * address, as many as its threshold at that moment, so when the one of the sender comes first and the threshold is
     * 1, or is lowered to 1 before the execution is mined, nothing else is checked. The execution can then:
     *
     * - run at the wrong nonce, when another transaction is mined first. A rejection cancels the wrong transaction;
     * - run twice, at two nonces, when it is sent twice.
     *
     * So the first approval must be tied to the hash. The one of the sender is not needed when the others reach the
     * threshold, and is safe when another owner comes first. See "When the sender must sign first" in
     * `docs/projectDocs/safeTransactionLifecycle.md`.
     */
    isSignatureRequired = (params: ISafeSignatureRequiredParams): boolean => {
        const { confirmations, threshold, sender } = params;

        const tiedConfirmations = this.getTiedConfirmations({
            confirmations,
            sender,
        });

        // Also false when the sender has signed, as no address is lower than itself.
        return (
            tiedConfirmations.length < threshold &&
            tiedConfirmations.every(
                ({ owner }) => BigInt(sender) < BigInt(owner),
            )
        );
    };

    /**
     * Confirmations the Safe checks against the hash when the sender executes: all but an on-chain approval of the
     * sender, see `isSignatureRequired`.
     */
    getTiedConfirmations = (
        params: ISafeTiedConfirmationsParams,
    ): ISafeConfirmation[] => {
        const { confirmations, sender } = params;

        return confirmations.filter(
            (confirmation) =>
                !(
                    addressUtils.isAddressEqual(confirmation.owner, sender) &&
                    this.isApprovedHash(confirmation)
                ),
        );
    };

    private getState = (
        params: ISafeLifecycleParams,
        approvals: ISafeLifecycleApprovals,
    ): SafeLifecycleState => {
        const { transaction, hasPendingExecution } = params;

        if (transaction.isExecuted && transaction.isSuccessful != null) {
            return transaction.isSuccessful
                ? SafeLifecycleState.SUCCESS
                : SafeLifecycleState.FAILED;
        }

        if (this.getCancellation(params) != null) {
            return SafeLifecycleState.CANCELLED;
        }

        // The queue can lag behind the chain, so a used nonce alone does not tell an executed transaction from a
        // cancelled one.
        if (this.isNonceUsed(params)) {
            return SafeLifecycleState.OUTCOME_UNKNOWN;
        }

        if (hasPendingExecution) {
            return SafeLifecycleState.EXECUTION_PENDING;
        }

        return approvals.missingCount > 0
            ? SafeLifecycleState.AWAITING_CONFIRMATIONS
            : SafeLifecycleState.AWAITING_EXECUTION;
    };

    private getCancellation = (
        params: ISafeLifecycleParams,
    ): SafeCancellation | undefined => {
        const { transaction, safe, nonceUsedBy } = params;

        if (
            transaction.isExecuted ||
            nonceUsedBy == null ||
            nonceUsedBy.toLowerCase() === transaction.safeTxHash.toLowerCase()
        ) {
            return undefined;
        }

        return this.isRejection(nonceUsedBy, transaction.nonce, safe)
            ? SafeCancellation.REJECTED
            : SafeCancellation.REPLACED;
    };

    private getSlot = (params: ISafeLifecycleParams): ISafeLifecycleSlot => {
        const { transaction, safe, competitors } = params;

        const isNonceUsed = this.isNonceUsed(params);

        return {
            isNonceUsed,
            isNext:
                !isNonceUsed &&
                BigInt(transaction.nonce) === BigInt(safe.nonce),
            rejection: competitors?.find(({ safeTxHash, nonce }) =>
                this.isRejection(safeTxHash, nonce, safe),
            ),
        };
    };

    private getApprovals = (
        confirmations: ISafeConfirmation[],
        safe: SafeAuthority,
        wallet?: ISafeLifecycleWallet,
    ): ISafeLifecycleApprovals => {
        const counted = safeTransactionUtils.getCurrentOwnerConfirmations({
            transaction: { confirmations },
            owners: safe.owners,
        });

        return {
            confirmations: counted,
            missingCount: Math.max(safe.threshold - counted.length, 0),
            hasWalletApproved: counted.some(({ owner }) =>
                addressUtils.isAddressEqual(owner, wallet?.address),
            ),
        };
    };

    private getActions = (
        params: ISafeLifecycleParams,
        approvals: ISafeLifecycleApprovals,
        slot: ISafeLifecycleSlot,
    ): ISafeLifecycleActions => {
        const { transaction, safe, competitors, wallet, hasPendingExecution } =
            params;

        const commonChecks: SafeActionChecks = {
            NONCE_USED: slot.isNonceUsed,
            ...this.getWalletChecks(safe, wallet),
        };
        const executeChecks: SafeActionChecks = {
            ...commonChecks,
            EXECUTION_PENDING: hasPendingExecution,
            WAITING_FOR_NONCE: !slot.isNext,
        };

        const rejectionApprovals = this.getApprovals(
            slot.rejection?.confirmations ?? [],
            safe,
            wallet,
        );
        const rejectChecks: SafeActionChecks = {
            IS_REJECTION: this.isRejection(
                transaction.safeTxHash,
                transaction.nonce,
                safe,
            ),
            QUEUE_UNKNOWN: competitors == null,
            ALREADY_APPROVED: rejectionApprovals.hasWalletApproved,
        };

        return {
            approve: this.getAction({
                ...commonChecks,
                ALREADY_APPROVED: approvals.hasWalletApproved,
            }),
            execute: this.getExecuteAction(
                {
                    ...executeChecks,
                    // The approvals are already given, so any wallet can send them.
                    NOT_OWNER: false,
                    BELOW_THRESHOLD: approvals.missingCount > 0,
                },
                approvals.confirmations,
                safe,
                wallet,
            ),
            approveAndExecute: this.getExecuteAction(
                {
                    ...executeChecks,
                    ...this.getLastApprovalChecks(approvals),
                    ALREADY_APPROVED: approvals.hasWalletApproved,
                },
                approvals.confirmations,
                safe,
                wallet,
            ),
            reject: this.getAction({
                ...commonChecks,
                ...rejectChecks,
                // The first rejection of a nonce is a proposal, which needs a signature. A queued one takes an
                // on-chain approval too.
                CONTRACT_WALLET_UNSUPPORTED:
                    slot.rejection == null && wallet?.isContractWallet,
            }),
            rejectAndExecute: this.getExecuteAction(
                {
                    ...executeChecks,
                    ...rejectChecks,
                    ...this.getLastApprovalChecks(rejectionApprovals),
                },
                rejectionApprovals.confirmations,
                safe,
                wallet,
            ),
        };
    };

    // Checks of an action that gives the last missing approval and executes.
    private getLastApprovalChecks = (
        approvals: ISafeLifecycleApprovals,
    ): SafeActionChecks => ({
        BELOW_THRESHOLD: approvals.missingCount > 1,
        THRESHOLD_REACHED: approvals.missingCount === 0,
    });

    private getWalletChecks = (
        safe: SafeAuthority,
        wallet?: ISafeLifecycleWallet,
    ): SafeActionChecks => ({
        WALLET_REQUIRED: wallet == null,
        NOT_OWNER: !safe.owners.some((owner) =>
            addressUtils.isAddressEqual(owner, wallet?.address),
        ),
    });

    // The order of the enum is the order in which the reasons apply.
    private getAction = (checks: SafeActionChecks): ISafeAction => ({
        blockedReason: Object.values(SafeActionBlockedReason).find(
            (reason) => checks[reason],
        ),
    });

    /**
     * An action that executes with the given confirmations and, where it is needed, the approval of the connected
     * owner.
     *
     * A contract wallet that would have to sign first is blocked: the app cannot produce its signature (ERC-1271) yet,
     * and `approveHash` does not replace it, see `isSignatureRequired`.
     */
    private getExecuteAction = (
        checks: SafeActionChecks,
        confirmations: ISafeConfirmation[],
        safe: SafeAuthority,
        wallet?: ISafeLifecycleWallet,
    ): ISafeExecuteAction => {
        const requiresSignature =
            wallet != null &&
            this.isSignatureRequired({
                confirmations,
                threshold: safe.threshold,
                sender: wallet.address,
            });

        return {
            ...this.getAction({
                ...checks,
                CONTRACT_WALLET_UNSUPPORTED:
                    requiresSignature && wallet.isContractWallet,
            }),
            requiresSignature,
        };
    };

    // An on-chain approval is stored as a signature whose last byte, `v`, is 1. A contract signature has its own layout.
    private isApprovedHash = (confirmation: ISafeConfirmation): boolean =>
        confirmation.signatureType !== 'CONTRACT_SIGNATURE' &&
        confirmation.signature.endsWith('01');

    private isNonceUsed = (params: ISafeLifecycleParams): boolean => {
        const { transaction, safe, nonceUsedBy } = params;

        return (
            transaction.isExecuted ||
            nonceUsedBy != null ||
            BigInt(transaction.nonce) < BigInt(safe.nonce)
        );
    };

    private isRejection = (
        safeTxHash: string,
        nonce: string,
        safe: ISafeLifecycleSafe,
    ): boolean =>
        safeTransactionUtils.isRejection({
            safeTxHash,
            nonce,
            safeAddress: safe.address,
            chainId: safe.chainId,
        });
}

export const safeTransactionLifecycleUtils =
    new SafeTransactionLifecycleUtils();
