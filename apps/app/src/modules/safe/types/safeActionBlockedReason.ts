/**
 * Why the connected wallet cannot take an action on a Safe transaction. When several reasons apply, the first one in
 * this order is returned: what holds for everyone comes before what depends on the wallet. So an action blocked with
 * `WALLET_REQUIRED` or `NOT_OWNER` is one that an owner could take.
 */
export enum SafeActionBlockedReason {
    /** The nonce is used, so the transaction has executed or never will. */
    NONCE_USED = 'NONCE_USED',
    /** The transaction is itself the rejection of its nonce, so it cannot be rejected. */
    IS_REJECTION = 'IS_REJECTION',
    /** The other transactions at the nonce are not known, so a queued rejection could be missed. */
    QUEUE_UNKNOWN = 'QUEUE_UNKNOWN',
    /** This browser sent an execution that has not settled yet. Blocks only the actions that execute. */
    EXECUTION_PENDING = 'EXECUTION_PENDING',
    /** An earlier nonce has to execute first. */
    WAITING_FOR_NONCE = 'WAITING_FOR_NONCE',
    /** Approvals are missing, also after the one of the connected owner when the action gives it. */
    BELOW_THRESHOLD = 'BELOW_THRESHOLD',
    /** There are enough approvals already, so no approval is left to give together with the execution. */
    THRESHOLD_REACHED = 'THRESHOLD_REACHED',
    /** No wallet is connected. */
    WALLET_REQUIRED = 'WALLET_REQUIRED',
    /** The connected wallet is not a current owner of the Safe. */
    NOT_OWNER = 'NOT_OWNER',
    /** The connected owner has already approved the transaction, or its queued rejection when rejecting. */
    ALREADY_APPROVED = 'ALREADY_APPROVED',
    /** The action needs a signature that the app cannot get from a contract wallet yet. */
    CONTRACT_WALLET_UNSUPPORTED = 'CONTRACT_WALLET_UNSUPPORTED',
}
