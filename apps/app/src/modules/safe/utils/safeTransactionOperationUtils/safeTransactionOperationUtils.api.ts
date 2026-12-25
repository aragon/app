import type { EthSafeTransaction } from '@safe-global/protocol-kit';
import type { Hex, TransactionReceipt } from 'viem';
import type { Network } from '@/shared/api/daoService';
import type {
    ISafeConfirmation,
    ISafeMultisigTransaction,
} from '@/shared/api/safeService';
import type {
    ISafeExecutionReceipt,
    SafeExecutionOutcome,
} from '../safeExecutionOutcomeUtils';
import type {
    ISafeTransactionCall,
    SafeProtocolKit,
} from '../safeProtocolKitUtils';

export interface ISafeOwnerAuthority {
    /**
     * Current owners of the Safe, read from the chain.
     */
    owners: string[];
    /**
     * Current threshold of the Safe, read from the chain.
     */
    threshold: number;
    /**
     * Nonce the Safe executes next, read from the chain.
     */
    currentNonce: number;
}

export interface IReadOwnerAuthorityParams {
    /**
     * Protocol kit of the Safe. Reading is enough.
     */
    protocolKit: SafeProtocolKit;
    /**
     * Owner to check.
     */
    owner: string;
}

export interface ICanSignParams {
    /**
     * Owner about to sign.
     */
    owner: string;
    /**
     * Version of the Safe, as reported by the Safe transaction service.
     */
    safeVersion: string | null;
    /**
     * ID of the chain the Safe is deployed on.
     */
    chainId: number;
}

export interface IBuildSafeTransactionParams {
    /**
     * Protocol kit hashing the transaction for the Safe.
     */
    protocolKit: SafeProtocolKit;
    /**
     * Reviewed transaction to rebuild.
     */
    transaction: ISafeMultisigTransaction;
    /**
     * Hash the owner reviewed.
     */
    expectedSafeTxHash: string;
}

export interface ISignSafeTransactionParams {
    /**
     * Protocol kit signing as the owner.
     */
    protocolKit: SafeProtocolKit;
    /**
     * Owner signing the transaction.
     */
    owner: string;
    /**
     * Transaction to sign, as built by `buildSafeTransaction`.
     */
    safeTransaction: EthSafeTransaction;
    /**
     * ID of the chain the Safe is deployed on.
     */
    chainId: number;
}

export interface ISafeTransactionReference {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe.
     */
    safeAddress: string;
    /**
     * Hash of the Safe transaction.
     */
    safeTxHash: string;
}

/**
 * Approval of an owner, by signature or by an onchain `approveHash`.
 */
export interface ISafeApprovalReference extends ISafeTransactionReference {
    /**
     * Owner that approved the transaction.
     */
    owner: string;
    /**
     * Signature of the owner. Left out for an onchain approval, which has none of its own.
     */
    signature?: string;
}

export interface IIsHashApprovedParams
    extends Pick<
        ISafeApprovalReference,
        'safeAddress' | 'safeTxHash' | 'owner'
    > {
    /**
     * Receipt of the transaction that was meant to approve the hash.
     */
    receipt: TransactionReceipt;
}

/**
 * Signature of an owner and the transaction it approves.
 */
export interface ISubmitSafeSignatureParams extends ISafeApprovalReference {
    /**
     * Signature of the owner.
     */
    signature: string;
}

export interface IPrepareSafeProposalParams extends IReadOwnerAuthorityParams {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe.
     */
    safeAddress: string;
    /**
     * Calls the Safe makes, in order.
     */
    calls: ISafeTransactionCall[];
}

export interface IPrepareSafeRejectionParams extends IReadOwnerAuthorityParams {
    /**
     * Nonce to reject.
     */
    rejectedNonce: string;
}

export interface IPrepareSafeApprovalParams
    extends IReadOwnerAuthorityParams,
        ISafeTransactionReference {}

export interface IPrepareSafeExecutionParams extends ISafeTransactionReference {
    /**
     * Protocol kit of the Safe. Reading is enough.
     */
    protocolKit: SafeProtocolKit;
}

/**
 * Transaction checked against the current state of the Safe.
 */
export interface IQueuedSafeTransaction extends ISafeOwnerAuthority {
    /**
     * Transaction as the Safe transaction service holds it.
     */
    transaction: ISafeMultisigTransaction;
    /**
     * The same transaction as the protocol kit signs it, checked to hash to `transaction.safeTxHash`.
     */
    safeTransaction: EthSafeTransaction;
}

/**
 * Transaction ready for the approval of an owner.
 */
export interface IPreparedSafeTransaction extends IQueuedSafeTransaction {
    /**
     * Whether the owner has already approved it.
     */
    isApproved: boolean;
}

export interface ISubmitSafeProposalParams extends ISubmitSafeSignatureParams {
    /**
     * Transaction the owner signed.
     */
    safeTransaction: EthSafeTransaction;
}

export enum SafeSignatureSubmission {
    /**
     * The service holds the signature.
     */
    ACCEPTED = 'ACCEPTED',
    /**
     * The service gave no definitive answer and does not show the signature yet: the caller offers to re-check.
     */
    UNCERTAIN = 'UNCERTAIN',
}

/**
 * Why an execution was not sent, or what it produced.
 *
 * `AUTHORITY_CHANGED`, `NONCE_CHANGED`, `CONTRACT_WALLET_UNSUPPORTED` and `REJECTED` are refusals: nothing was sent
 * and the collected signatures are untouched. `EFFECT_MISSING` is the opposite: the transaction executed, its nonce is
 * used up, and the effect the caller expected is absent from the receipt.
 */
export enum SafeExecutionResult {
    /**
     * The approvals of the current owners do not reach the current threshold.
     */
    AUTHORITY_CHANGED = 'AUTHORITY_CHANGED',
    /**
     * The nonce of the transaction is not the current one of the Safe. The transaction may have executed already, so
     * its outcome has to be looked up before anything is offered again.
     */
    NONCE_CHANGED = 'NONCE_CHANGED',
    /**
     * The sender has to sign first, which a contract wallet cannot do yet.
     */
    CONTRACT_WALLET_UNSUPPORTED = 'CONTRACT_WALLET_UNSUPPORTED',
    /**
     * The Safe refuses the transaction in a simulation, for example because a signature no longer passes.
     */
    REJECTED = 'REJECTED',
    /**
     * Executed, and its calls succeeded.
     */
    EXECUTED = 'EXECUTED',
    /**
     * Executed, but without the effect the caller expected.
     */
    EFFECT_MISSING = 'EFFECT_MISSING',
    /**
     * Sent, but it did not succeed. The outcome tells whether the nonce is used up.
     */
    FAILED = 'FAILED',
}

/**
 * Result of an execution that was not sent.
 */
export interface ISafeExecutionRefusal {
    /**
     * Why it was not sent.
     */
    result:
        | SafeExecutionResult.AUTHORITY_CHANGED
        | SafeExecutionResult.NONCE_CHANGED
        | SafeExecutionResult.CONTRACT_WALLET_UNSUPPORTED
        | SafeExecutionResult.REJECTED;
}

export interface ISafeSentExecution {
    /**
     * Hash of the onchain transaction that executes the Safe transaction.
     */
    hash: Hex;
}

/**
 * Result of an execution that was mined. Only `FAILED` can carry an outcome other than `EXECUTION_SUCCESS`, so a caller
 * cannot map a successful outcome through a table of failure copy.
 */
export type ISafeSettledExecution =
    | {
          result: SafeExecutionResult.FAILED;
          hash: Hex;
          outcome: Exclude<
              SafeExecutionOutcome,
              SafeExecutionOutcome.EXECUTION_SUCCESS
          >;
      }
    | {
          result:
              | SafeExecutionResult.EXECUTED
              | SafeExecutionResult.EFFECT_MISSING;
          hash: Hex;
          outcome: SafeExecutionOutcome.EXECUTION_SUCCESS;
      };

/**
 * Discriminated so a caller cannot read a hash that does not exist: a refusal has none.
 */
export type ISafeExecutionOutcomeReport =
    | ISafeExecutionRefusal
    | ISafeSettledExecution;

interface ISafeExecutionBaseParams extends ISafeTransactionReference {
    /**
     * Whether the caller's own effect landed, given the receipt of a successful Safe execution.
     *
     * A Safe reports success for a payload that accomplished nothing, such as a delegate call into an address with no
     * code, so a caller expecting a specific onchain effect must prove it from the receipt rather than trust the Safe's
     * event. Called only when the outcome is `EXECUTION_SUCCESS`.
     */
    verifyEffect?: (receipt: ISafeExecutionReceipt) => boolean;
}

export interface ISendSafeExecutionParams extends ISafeTransactionReference {
    /**
     * Protocol kit bound to the Safe and the connected wallet.
     */
    protocolKit: SafeProtocolKit;
    /**
     * Transaction to execute, as built by `buildSafeTransaction`.
     */
    safeTransaction: EthSafeTransaction;
    /**
     * Confirmations collected for the transaction, in any order.
     */
    confirmations: ISafeConfirmation[];
    /**
     * Address of the connected wallet, which sends the execution. It does not have to be an owner.
     */
    sender: string;
    /**
     * Throws when the connected wallet is no longer the sender on the chain of the Safe. Called after the sender signed
     * and right before the execution is sent, as the wallet uses whichever account is active.
     */
    assertWallet: () => void;
}

export interface IResumeSafeExecutionParams extends ISafeExecutionBaseParams {
    /**
     * Hash of the execution sent before.
     */
    hash: Hex;
}

export interface IFollowSafeExecutionParams extends IResumeSafeExecutionParams {
    /**
     * Called with the new hash if the wallet replaces the execution. An error it throws is only logged, as it must not
     * make a known hash disappear.
     */
    onSubmitted?: (hash: Hex) => void;
}

export interface IExecuteSafeTransactionParams
    extends ISendSafeExecutionParams,
        ISafeExecutionBaseParams {
    /**
     * Called once the hash of the execution is known, before its receipt is awaited, and again as for
     * `IFollowSafeExecutionParams`.
     */
    onSubmitted?: (hash: Hex) => void;
}
