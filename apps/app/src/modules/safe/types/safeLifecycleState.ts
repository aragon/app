/**
 * State of a proposed Safe transaction, named after the states of the `safe-tx-lifecycle` spec. It is calculated from
 * the known facts on every read and never stored, see `docs/projectDocs/safeTransactionLifecycle.md`.
 */
export enum SafeLifecycleState {
    /** Fewer approvals than the threshold. */
    AWAITING_CONFIRMATIONS = 'AWAITING_CONFIRMATIONS',
    /** Enough approvals. It can execute only once its nonce is the current one of the Safe. */
    AWAITING_EXECUTION = 'AWAITING_EXECUTION',
    /** This browser sent an execution that has not settled yet. */
    EXECUTION_PENDING = 'EXECUTION_PENDING',
    /** Executed, and its calls succeeded. */
    SUCCESS = 'SUCCESS',
    /** Executed, but its calls failed. The nonce is used up. */
    FAILED = 'FAILED',
    /** Another transaction is known to have used its nonce. */
    CANCELLED = 'CANCELLED',
    /** Its nonce is used, but it is not known yet by what, or with which result. Not a state of the spec. */
    OUTCOME_UNKNOWN = 'OUTCOME_UNKNOWN',
}

/**
 * What cancelled a transaction.
 */
export enum SafeCancellation {
    /** The rejection of its nonce was executed. */
    REJECTED = 'REJECTED',
    /** Any other transaction with the same nonce was executed. */
    REPLACED = 'REPLACED',
}
