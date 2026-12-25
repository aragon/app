import type {
    ISafeConfirmation,
    ISafeInfo,
    ISafeMultisigTransaction,
} from '@/shared/api/safeService';
import type { SafeActionBlockedReason } from './safeActionBlockedReason';
import type {
    SafeCancellation,
    SafeLifecycleState,
} from './safeLifecycleState';

/**
 * Facts about the Safe that the lifecycle rules need.
 */
export interface ISafeLifecycleSafe
    extends Pick<ISafeInfo, 'address' | 'nonce' | 'owners' | 'threshold'> {
    /**
     * ID of the chain the Safe is deployed on.
     */
    chainId: number;
}

/**
 * The connected wallet.
 */
export interface ISafeLifecycleWallet {
    /**
     * Address of the wallet.
     */
    address: string;
    /**
     * Whether the wallet is a contract that cannot sign a message like an ordinary account. An EIP-7702 account has
     * code but signs like an ordinary account, so it is not one.
     */
    isContractWallet: boolean;
}

/**
 * Another queued transaction at the same nonce.
 */
export type ISafeLifecycleCompetitor = Pick<
    ISafeMultisigTransaction,
    'safeTxHash' | 'nonce' | 'confirmations'
>;

/**
 * Facts the lifecycle of a proposed transaction is calculated from.
 */
export interface ISafeLifecycleParams {
    /**
     * Transaction to describe.
     */
    transaction: Pick<
        ISafeMultisigTransaction,
        'safeTxHash' | 'nonce' | 'confirmations' | 'isExecuted' | 'isSuccessful'
    >;
    /**
     * Safe the transaction belongs to.
     */
    safe: ISafeLifecycleSafe;
    /**
     * Other queued transactions at the same nonce, taken from the whole queue of the Safe and never from one page of a
     * list. Undefined when they are not known.
     */
    competitors?: ISafeLifecycleCompetitor[];
    /**
     * Hash of the Safe transaction that used the nonce, when known.
     */
    nonceUsedBy?: string;
    /**
     * Connected wallet, undefined when there is none.
     */
    wallet?: ISafeLifecycleWallet;
    /**
     * Whether this browser sent an execution of the transaction that has not settled yet.
     */
    hasPendingExecution: boolean;
}

/**
 * Whether the connected wallet can take an action.
 */
export interface ISafeAction {
    /**
     * Why the action is blocked, undefined when it is available.
     */
    blockedReason?: SafeActionBlockedReason;
}

/**
 * Whether the connected wallet can take an action that executes a transaction.
 */
export interface ISafeExecuteAction extends ISafeAction {
    /**
     * Whether the owner has to sign the hash before executing, which is one more wallet prompt. The Safe does not check
     * the hash for an owner who only sends the execution, so an execution whose first approval is that one can run at
     * another nonce, or twice. See "When the sender must sign first" in `docs/projectDocs/safeTransactionLifecycle.md`.
     */
    requiresSignature: boolean;
}

/**
 * Approvals of a transaction, counted against the live owners and threshold. They are for display: a contract signature
 * can become invalid later, so an execution checks them on-chain.
 */
export interface ISafeLifecycleApprovals {
    /**
     * Confirmations that count: one per current owner, with a well-formed signature.
     */
    confirmations: ISafeConfirmation[];
    /**
     * Number of approvals still missing, zero when there are enough.
     */
    missingCount: number;
    /**
     * Whether the connected wallet is one of the owners who approved.
     */
    hasWalletApproved: boolean;
}

/**
 * Position of a transaction in the queue of the Safe.
 */
export interface ISafeLifecycleSlot {
    /**
     * Whether its nonce is used, so the transaction has executed or never will.
     */
    isNonceUsed: boolean;
    /**
     * Whether its nonce is the current one of the Safe.
     */
    isNext: boolean;
    /**
     * Queued rejection of the nonce, undefined when there is none or the competitors are not known.
     */
    rejection?: ISafeLifecycleCompetitor;
}

/**
 * Actions on a proposed transaction.
 */
export interface ISafeLifecycleActions {
    /**
     * Approve without executing. Stays available past the threshold.
     */
    approve: ISafeAction;
    /**
     * Execute with the approvals already given.
     */
    execute: ISafeExecuteAction;
    /**
     * Give the last missing approval and execute.
     */
    approveAndExecute: ISafeExecuteAction;
    /**
     * Propose the rejection of the nonce, or approve the one already queued.
     */
    reject: ISafeAction;
    /**
     * Give the last approval a rejection of the nonce needs and execute it.
     */
    rejectAndExecute: ISafeExecuteAction;
}

/**
 * Lifecycle of a proposed transaction, as seen by the connected wallet.
 */
export interface ISafeLifecycle {
    /**
     * State of the transaction.
     */
    state: SafeLifecycleState;
    /**
     * What cancelled the transaction, set only when the state is `CANCELLED`.
     */
    cancellation?: SafeCancellation;
    /**
     * Position of the transaction in the queue.
     */
    slot: ISafeLifecycleSlot;
    /**
     * Approvals of the transaction.
     */
    approvals: ISafeLifecycleApprovals;
    /**
     * What the connected wallet can do with the transaction.
     */
    actions: ISafeLifecycleActions;
}

/**
 * Facts the actions on a transaction that is not proposed yet are calculated from.
 */
export interface ISafeDraftActionsParams {
    /**
     * Safe the transaction is created for.
     */
    safe: Pick<ISafeLifecycleSafe, 'owners' | 'threshold'>;
    /**
     * Whether nothing queued holds the current nonce of the Safe. A new transaction takes the lowest free nonce, so
     * it can then execute without waiting.
     */
    isCurrentNonceFree: boolean;
    /**
     * Connected wallet, undefined when there is none.
     */
    wallet?: ISafeLifecycleWallet;
}

/**
 * Actions on a transaction that is not proposed yet.
 */
export interface ISafeDraftActions {
    /**
     * Propose the transaction without executing it.
     */
    create: ISafeAction;
    /**
     * Execute the transaction directly, without a proposal.
     */
    createAndExecute: ISafeExecuteAction;
}

/**
 * Confirmations of a transaction and the account that sends its execution.
 */
export interface ISafeTiedConfirmationsParams {
    /**
     * Confirmations of current owners, one per owner.
     */
    confirmations: ISafeConfirmation[];
    /**
     * Address that sends the execution.
     */
    sender: string;
}

/**
 * Facts that decide whether the sender of an execution has to sign first.
 */
export interface ISafeSignatureRequiredParams
    extends ISafeTiedConfirmationsParams {
    /**
     * Threshold of the Safe.
     */
    threshold: number;
}
