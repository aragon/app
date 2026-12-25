import {
    type Hex,
    InsufficientFundsError,
    MethodNotFoundRpcError,
    MethodNotSupportedRpcError,
    TransactionRejectedRpcError,
    UnauthorizedProviderError,
    UnsupportedProviderMethodError,
    UserRejectedRequestError,
} from 'viem';
import {
    ConnectorAccountNotFoundError,
    ConnectorChainMismatchError,
} from 'wagmi';
import { isRecord } from '@/shared/api/safeService/domain/safeDomainUtils';

/**
 * Why nothing can be signed. The values double as translation keys of the dialogs that report them.
 */
export type SafeOperationErrorReason =
    | 'notOwner'
    | 'invalidThreshold'
    | 'hashMismatch'
    | 'alreadyApproved'
    | 'notExecutable'
    | 'simulationFailed'
    | 'contractWalletUnsupported';

/**
 * A check made before the wallet opens failed, so nothing was signed or sent.
 */
export class SafeOperationError extends Error {
    /**
     * Check that failed.
     */
    readonly reason: SafeOperationErrorReason;

    constructor(reason: SafeOperationErrorReason) {
        super(reason);

        this.name = 'SafeOperationError';
        this.reason = reason;
    }
}

/**
 * Whether the transaction was executed, replaced or removed, or lost its approvals, since the caller read it.
 */
export const isNotExecutableError = (error: unknown): boolean =>
    error instanceof SafeOperationError && error.reason === 'notExecutable';

/**
 * The outer transaction is known, but its receipt or effect could not be reconciled yet. The hash
 * is carried deliberately so a caller can persist it instead of offering a second send.
 */
export class SafeExecutionPendingError extends Error {
    readonly hash: Hex;

    constructor(hash: Hex, options?: ErrorOptions) {
        super(
            'Safe execution was broadcast, but its outcome could not be reconciled',
            options,
        );
        this.name = 'SafeExecutionPendingError';
        this.hash = hash;
    }
}

/**
 * `sendTransaction` failed for a reason that is not a wallet rejection, so it cannot be known
 * whether the transaction reached the mempool. Distinct from `SafeExecutionPendingError`: there is
 * no hash to persist, so a caller must record the uncertainty (and never offer a blind resend)
 * rather than treat the failure as a clean retry.
 */
export class SafeExecutionSubmissionError extends Error {
    name = 'SafeExecutionSubmissionError';
}

const walkErrorCauseChain = (
    error: unknown,
    predicate: (cause: unknown) => boolean,
): boolean => {
    const seen = new Set<object>();
    let current = error;

    while (isRecord(current) && !seen.has(current)) {
        if (predicate(current)) {
            return true;
        }
        seen.add(current);
        current = current.cause;
    }

    return false;
};

/**
 * A wallet rejection means the transaction was never broadcast, so the collected signatures are
 * intact and the action is cleanly retryable. Viem normalizes provider rejections to typed errors,
 * which may be wrapped in a `TransactionExecutionError`; inspect the full cause chain instead of
 * guessing from message text. The raw EIP-1193 code remains supported for connectors that surface
 * `4001` without Viem's class.
 */
export const isUserRejectionError = (error: unknown): boolean =>
    walkErrorCauseChain(
        error,
        (cause) =>
            cause instanceof UserRejectedRequestError ||
            (isRecord(cause) && cause.code === 4001),
    );

/**
 * These Viem/Wagmi errors are definitive pre-broadcast refusals. Unknown transport/RPC failures
 * stay uncertain: without a returned hash, a caller must reconcile them before offering a resend.
 * `ConnectorNotConnectedError` is a core error that the public React `wagmi` entry point does not
 * export, so its exact class name is the only available discriminant.
 */
export const isKnownPreBroadcastError = (error: unknown): boolean =>
    walkErrorCauseChain(
        error,
        (cause) =>
            cause instanceof InsufficientFundsError ||
            cause instanceof MethodNotFoundRpcError ||
            cause instanceof MethodNotSupportedRpcError ||
            cause instanceof TransactionRejectedRpcError ||
            cause instanceof UnauthorizedProviderError ||
            cause instanceof UnsupportedProviderMethodError ||
            cause instanceof ConnectorAccountNotFoundError ||
            cause instanceof ConnectorChainMismatchError ||
            (isRecord(cause) && cause.name === 'ConnectorNotConnectedError'),
    );
