import {
    getMultiSendCallOnlyDeployments,
    getMultiSendDeployments,
} from '@safe-global/safe-deployments';
import type { ISafeMultisigTransaction } from '@/shared/api/safeService';
import {
    type ISafeCall,
    maxSafeBatchDepth,
    SafeBatchStatus,
    safeTransactionEnvelopeUtils,
} from '../safeTransactionEnvelopeUtils';

/**
 * What an owner is warned about before approving a transaction. The values double as translation keys.
 */
export enum SafeTransactionWarning {
    /**
     * A call runs the code of another contract as if it were the Safe's own, which can change its owners or its code.
     */
    EXTERNAL_CODE = 'externalCode',
    /**
     * Part of a batch could not be read, so the calls shown are not all of them.
     */
    INCOMPLETE_ACTION = 'incompleteAction',
    /**
     * The Safe pays for the gas of the execution, at a price and to a receiver chosen by whoever created it.
     */
    GAS_REFUND = 'gasRefund',
    /**
     * The last simulation of the transaction failed.
     */
    LIKELY_TO_FAIL = 'likelyToFail',
}

export interface ISafeReviewedCall {
    /**
     * Call as carried by the transaction.
     */
    call: ISafeCall;
    /**
     * Nesting level, 0 for the transaction itself.
     */
    depth: number;
}

export interface ISafeReviewedCalls {
    /**
     * Calls the transaction makes, the ones of a batch after the batch itself.
     */
    calls: ISafeReviewedCall[];
    /**
     * Whether these are all of them.
     */
    isComplete: boolean;
}

/**
 * Every MultiSend and MultiSendCallOnly deployment of `safe-deployments` for Safe 1.3.0, 1.4.1 and 1.5.0 (canonical,
 * eip155 and zkSync), lowercased for comparison. The protocol kit batches through whichever deployment the registry
 * lists first for a chain, which is not always the canonical one (e.g. eip155 on Sepolia), so a batch the app built
 * itself must not be reported as an unrecognised delegate target.
 */
const trustedDelegateTargets = new Set(
    ['1.3.0', '1.4.1', '1.5.0'].flatMap((version) =>
        [getMultiSendDeployments, getMultiSendCallOnlyDeployments].flatMap(
            (getDeployments) =>
                Object.values(
                    getDeployments({ version })?.deployments ?? {},
                ).map(({ address }) => address.toLowerCase()),
        ),
    ),
);

/**
 * Warnings about the content of a Safe transaction. They need no network read, and block none of its actions.
 */
class SafeTransactionWarningUtils {
    /**
     * Warnings of the transaction as a whole.
     */
    getWarnings = (
        transaction: ISafeMultisigTransaction,
    ): SafeTransactionWarning[] => [
        ...this.getCallWarnings(this.collectCalls(transaction)),
        ...(BigInt(transaction.gasPrice) > BigInt(0)
            ? [SafeTransactionWarning.GAS_REFUND]
            : []),
    ];

    /**
     * Warnings of each action of a transaction, in the order the backend lists the actions: the calls of a batch it can
     * read in full, else the transaction itself.
     */
    getActionWarnings = (
        transaction: ISafeMultisigTransaction,
    ): SafeTransactionWarning[][] => {
        const batch = safeTransactionEnvelopeUtils.getCall(transaction);
        const { status, calls } = safeTransactionEnvelopeUtils.inspectBatch(
            batch.data,
        );

        if (status !== SafeBatchStatus.COMPLETE || calls.length === 0) {
            return [this.getCallWarnings(this.collectCalls(transaction))];
        }

        return calls.map((call) => {
            const { calls: innerCalls, isComplete } = this.flattenCall(call, 1);

            // Included in every action, as a batch run by an unknown contract makes all of them run its code.
            return this.getCallWarnings({
                calls: [{ call: batch, depth: 0 }, ...innerCalls],
                isComplete,
            });
        });
    };

    /**
     * Whether the target of a delegate call is a known batching contract of Safe.
     */
    isTrustedDelegateTarget = (address: string): boolean =>
        trustedDelegateTargets.has(address.toLowerCase());

    /**
     * Flattens a transaction into the calls it actually executes, depth first, and reports whether the
     * list is the whole story. A batch whose packed calls do not add up yields the prefix that did
     * unpack, and the caller is told so — a decoded prefix is not a reviewed transaction.
     */
    collectCalls = (
        transaction: ISafeMultisigTransaction,
    ): ISafeReviewedCalls =>
        this.flattenCall(safeTransactionEnvelopeUtils.getCall(transaction), 0);

    private getCallWarnings = ({
        calls,
        isComplete,
    }: ISafeReviewedCalls): SafeTransactionWarning[] => {
        const hasExternalCode = calls.some(
            ({ call }) =>
                call.operation === 1 && !this.isTrustedDelegateTarget(call.to),
        );

        return [
            ...(hasExternalCode ? [SafeTransactionWarning.EXTERNAL_CODE] : []),
            ...(isComplete ? [] : [SafeTransactionWarning.INCOMPLETE_ACTION]),
        ];
    };

    private flattenCall = (
        call: ISafeCall,
        depth: number,
    ): ISafeReviewedCalls => {
        const { status, calls: innerCalls } =
            safeTransactionEnvelopeUtils.inspectBatch(call.data);

        if (status === SafeBatchStatus.NOT_A_BATCH) {
            return { calls: [{ call, depth }], isComplete: true };
        }

        // The cap bounds a hostile payload. Stopping short is not a complete review either.
        if (
            status === SafeBatchStatus.UNRECOGNIZED ||
            depth >= maxSafeBatchDepth
        ) {
            return { calls: [{ call, depth }], isComplete: false };
        }

        const collected = innerCalls.map((innerCall) =>
            this.flattenCall(innerCall, depth + 1),
        );

        return {
            calls: [
                { call, depth },
                ...collected.flatMap((entry) => entry.calls),
            ],
            isComplete:
                status === SafeBatchStatus.COMPLETE &&
                collected.every((entry) => entry.isComplete),
        };
    };
}

export const safeTransactionWarningUtils = new SafeTransactionWarningUtils();
