import { addressUtils } from '@aragon/gov-ui-kit';
import type { EthSafeTransaction } from '@safe-global/protocol-kit';
import { type Hex, isHex } from 'viem';
import {
    getBytecode,
    getTransactionReceipt,
    sendTransaction,
    waitForTransactionReceipt,
} from 'wagmi/actions';
import { wagmiConfig } from '@/modules/application/constants/wagmi';
import {
    SafeServiceError,
    safeService,
    safeTransactionService,
} from '@/shared/api/safeService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import {
    type ISafeExecutionReceipt,
    SafeExecutionOutcome,
    safeExecutionOutcomeUtils,
} from '../safeExecutionOutcomeUtils';
import {
    SafeProtocolKitError,
    safeProtocolKitUtils,
} from '../safeProtocolKitUtils';
import { safeTransactionEnvelopeUtils } from '../safeTransactionEnvelopeUtils';
import { safeTransactionLifecycleUtils } from '../safeTransactionLifecycleUtils';
import { safeTransactionLookupUtils } from '../safeTransactionLookupUtils';
import { safeTransactionUtils } from '../safeTransactionUtils';
import {
    isKnownPreBroadcastError,
    isUserRejectionError,
    SafeExecutionPendingError,
    SafeExecutionSubmissionError,
    SafeOperationError,
} from './safeOperationErrors';
import {
    type IBuildSafeTransactionParams,
    type ICanSignParams,
    type IExecuteSafeTransactionParams,
    type IReadOwnerAuthorityParams,
    type IResumeSafeExecutionParams,
    type ISafeExecutionOutcomeReport,
    type ISafeExecutionRefusal,
    type ISafeOwnerAuthority,
    type ISafeTransactionReference,
    type ISignSafeTransactionParams,
    type ISubmitSafeProposalParams,
    type ISubmitSafeSignatureParams,
    SafeExecutionResult,
    SafeSignatureSubmission,
} from './safeTransactionOperationUtils.api';

type SafeSignature = Parameters<EthSafeTransaction['addSignature']>[0];

type SafeReceiptWithHash = ISafeExecutionReceipt & {
    transactionHash?: unknown;
};

const isSameHash = (a: string, b: string): boolean =>
    a.toLowerCase() === b.toLowerCase();

/**
 * Operations on a Safe transaction: the checks made before the wallet opens, signing, proposing, confirming, executing
 * and following an execution. They know nothing about React, translations or governance, so every dialog shares them
 * and turns their results into its own steps and texts.
 *
 * Decisions behind the operations: `docs/projectDocs/safeTransactionLifecycle.md`.
 */
class SafeTransactionOperationUtils {
    /**
     * Reads the owners, threshold and nonce from the chain.
     * @throws {SafeOperationError} When the wallet is no longer an owner or the owners cannot reach the threshold.
     */
    readOwnerAuthority = async (
        params: IReadOwnerAuthorityParams,
    ): Promise<ISafeOwnerAuthority> => {
        const { protocolKit, owner } = params;

        const [owners, threshold, currentNonce] = await Promise.all([
            protocolKit.getOwners(),
            protocolKit.getThreshold(),
            protocolKit.getNonce(),
        ]);

        if (!this.isOwner(owners, owner)) {
            throw new SafeOperationError('notOwner');
        }

        if (!safeTransactionUtils.hasValidThreshold({ threshold, owners })) {
            throw new SafeOperationError('invalidThreshold');
        }

        return { owners, threshold, currentNonce };
    };

    /**
     * Whether the Safe can verify a signature of the owner: older versions cannot verify the one of a contract wallet.
     */
    canSign = async (params: ICanSignParams): Promise<boolean> => {
        const { owner, safeVersion, chainId } = params;

        return (
            safeTransactionUtils.supportsEip1271Signatures(safeVersion) ||
            !(await this.isContractWallet(owner, chainId))
        );
    };

    /**
     * Rebuilds the protocol-kit transaction from the reviewed fields and checks it hashes to the reviewed transaction:
     * signing or executing fields that hash to anything else would authorise something that was never reviewed.
     * @throws {SafeOperationError} When the hashes differ.
     */
    buildSafeTransaction = async (
        params: IBuildSafeTransactionParams,
    ): Promise<EthSafeTransaction> => {
        const { protocolKit, transaction, expectedSafeTxHash } = params;

        const { EthSafeTransaction: SafeTransaction } = await import(
            '@safe-global/protocol-kit'
        );
        const envelope = safeTransactionEnvelopeUtils.getEnvelope(transaction);
        const safeTransaction = new SafeTransaction({
            ...envelope,
            nonce: Number(envelope.nonce),
        });
        const computedHash =
            await protocolKit.getTransactionHash(safeTransaction);

        if (
            !isSameHash(computedHash, expectedSafeTxHash) ||
            !isSameHash(transaction.safeTxHash, expectedSafeTxHash)
        ) {
            throw new SafeOperationError('hashMismatch');
        }

        return safeTransaction;
    };

    /**
     * Signs the transaction as the owner.
     * @throws {SafeProtocolKitError} When the wallet switched to another account during the prompt: it signs with
     * whichever account is active, so the signature is not the one of the owner.
     */
    sign = async (params: ISignSafeTransactionParams): Promise<string> => {
        const { protocolKit, owner, safeTransaction, chainId } = params;

        const { data: signature } =
            await protocolKit.signTypedData(safeTransaction);

        if (safeProtocolKitUtils.getOwnerConnection(owner, chainId) == null) {
            throw new SafeProtocolKitError('walletRequired');
        }

        return signature;
    };

    /**
     * Adds a transaction to the queue of the Safe with the signature of its first owner.
     */
    propose = (
        params: ISubmitSafeProposalParams,
    ): Promise<SafeSignatureSubmission> => {
        const {
            network,
            safeAddress,
            safeTxHash,
            owner,
            signature,
            safeTransaction,
        } = params;

        return this.submit(params, () =>
            safeTransactionService.proposeSafeTransaction({
                urlParams: { network, address: safeAddress },
                body: {
                    safeTransactionData: safeTransaction.data,
                    safeTxHash,
                    senderAddress: owner,
                    senderSignature: signature,
                    origin: 'Aragon',
                },
            }),
        );
    };

    /**
     * Adds the signature of an owner to a queued transaction.
     */
    confirm = (
        params: ISubmitSafeSignatureParams,
    ): Promise<SafeSignatureSubmission> => {
        const { network, safeTxHash, signature } = params;

        return this.submit(params, () =>
            safeTransactionService.confirmSafeTransaction({
                urlParams: { network, safeTxHash },
                body: { signature },
            }),
        );
    };

    /**
     * Checks again whether an uncertain submission landed.
     */
    recheckSubmission = async (
        params: ISubmitSafeSignatureParams,
    ): Promise<SafeSignatureSubmission> => {
        if (!(await this.isSignatureStored(params))) {
            return SafeSignatureSubmission.UNCERTAIN;
        }

        await this.sync(params);

        return SafeSignatureSubmission.ACCEPTED;
    };

    /**
     * Lets the backend store the current state of a transaction, so the workspace lists show it. What changed is
     * already on the service or the chain, so a failed sync is ignored: the backend picks the change up later.
     */
    sync = async (params: ISafeTransactionReference): Promise<void> => {
        const { network, safeAddress, safeTxHash } = params;

        await safeService
            .syncSafeTransaction({
                urlParams: { network, address: safeAddress, safeTxHash },
            })
            .catch(() => undefined);
    };

    /**
     * Executes a Safe transaction with the given confirmations and, where it is needed, the approval of the sender,
     * then waits for its receipt and reports what happened. Any wallet can send it: one that is not an owner only sends
     * the approvals already given.
     *
     * The owner that sends an execution may be asked to sign first. This is not a redundant prompt: do not remove it.
     * The Safe accepts the approval of the sender without checking the hash, so when it is the first approval by owner
     * address nothing ties the execution to its nonce. The execution can then run at a wrong nonce, or run twice when
     * it is sent twice. So the first approval of the payload is always tied to the hash, whatever the threshold was
     * when it was read:
     *
     * 1. The other approvals reach the threshold: an untied approval of the sender is left out.
     * 2. The approval of the sender is needed and another owner comes first: it is implied by sending.
     * 3. The approval of the sender is needed and would come first: the sender signs the hash. The app cannot do this
     *    for a contract wallet yet, so its execution is refused.
     *
     * See "When the sender must sign first" in `docs/projectDocs/safeTransactionLifecycle.md`.
     *
     * The order of the steps matters: owners and threshold come from the chain and not from the service, the simulation
     * needs the signatures attached, and the nonce is read last, right before the wallet opens.
     * @throws {SafeExecutionSubmissionError} When it is not known whether the execution was sent.
     * @throws {SafeExecutionPendingError} When it was sent, but its outcome is not known yet.
     */
    execute = async (
        params: IExecuteSafeTransactionParams,
    ): Promise<ISafeExecutionOutcomeReport> => {
        const { protocolKit, safeTransaction, assertWallet } = params;

        const signatures = await this.collectSignatures(params);

        if ('result' in signatures) {
            return signatures;
        }

        for (const signature of signatures) {
            safeTransaction.addSignature(signature);
        }

        const { buildSignatureBytes } = await import(
            '@safe-global/protocol-kit'
        );
        if (
            safeTransaction.encodedSignatures() !==
            buildSignatureBytes(signatures)
        ) {
            throw new Error(
                'Protocol Kit produced inconsistent Safe signature bytes',
            );
        }

        const canExecute =
            await protocolKit.isValidTransaction(safeTransaction);
        const data = await protocolKit.getEncodedTransaction(safeTransaction);
        const currentNonce = await protocolKit.getNonce();

        // Checked before the simulation, which also fails when the nonce moved.
        if (currentNonce !== safeTransaction.data.nonce) {
            return { result: SafeExecutionResult.NONCE_CHANGED };
        }

        if (!canExecute) {
            return { result: SafeExecutionResult.REJECTED };
        }

        assertWallet();

        const hash = await this.sendExecution(params, data as Hex);

        return this.followExecution(params, hash);
    };

    /**
     * Reports the outcome of an execution sent before. It only reads, and never sends another one.
     * @throws {SafeExecutionPendingError} When its outcome is not known yet.
     */
    resume = async (
        params: IResumeSafeExecutionParams,
    ): Promise<ISafeExecutionOutcomeReport> => {
        const { hash, network } = params;

        try {
            const receipt = await getTransactionReceipt(wagmiConfig, {
                hash,
                chainId: networkDefinitions[network].id,
            });

            return await this.settleExecution(
                params,
                receipt,
                this.getReceiptHash(receipt, hash),
            );
        } catch (cause: unknown) {
            throw new SafeExecutionPendingError(hash, { cause });
        }
    };

    /**
     * Sends a signature to the service. A refusal is thrown. Any other failure may hide an accepted signature, so the
     * service is asked for it once.
     */
    private submit = async (
        params: ISubmitSafeSignatureParams,
        write: () => Promise<unknown>,
    ): Promise<SafeSignatureSubmission> => {
        try {
            await write();
        } catch (error: unknown) {
            if (SafeServiceError.isDefinitiveWriteError(error)) {
                throw error;
            }

            return this.recheckSubmission(params).catch(
                () => SafeSignatureSubmission.UNCERTAIN,
            );
        }

        await this.sync(params);

        return SafeSignatureSubmission.ACCEPTED;
    };

    /**
     * Whether the service holds the transaction with this exact signature, not any confirmation of the owner: only that
     * proves the submission landed.
     */
    private isSignatureStored = async (
        params: ISubmitSafeSignatureParams,
    ): Promise<boolean> => {
        const { network, safeAddress, safeTxHash, owner, signature } = params;

        const transaction = await safeTransactionLookupUtils.findTransaction({
            network,
            address: safeAddress,
            safeTxHash,
        });

        return (
            transaction?.confirmations.some(
                (confirmation) =>
                    addressUtils.isAddressEqual(confirmation.owner, owner) &&
                    isSameHash(confirmation.signature, signature),
            ) === true
        );
    };

    /**
     * Signatures the execution is sent with, the first of them always tied to the hash: see `execute`.
     */
    private collectSignatures = async (
        params: IExecuteSafeTransactionParams,
    ): Promise<SafeSignature[] | ISafeExecutionRefusal> => {
        const { protocolKit, safeTransaction, network, sender, assertWallet } =
            params;

        const [threshold, owners] = await Promise.all([
            protocolKit.getThreshold(),
            protocolKit.getOwners(),
        ]);
        const { EthSafeSignature, generatePreValidatedSignature } =
            await import('@safe-global/protocol-kit');

        const confirmations = safeTransactionUtils.getCurrentOwnerConfirmations(
            { transaction: params, owners },
        );
        const tiedConfirmations =
            safeTransactionLifecycleUtils.getTiedConfirmations({
                confirmations,
                sender,
            });
        const signatures: SafeSignature[] = tiedConfirmations.map(
            ({ owner, signature, signatureType }) =>
                new EthSafeSignature(
                    owner,
                    signature,
                    signatureType === 'CONTRACT_SIGNATURE',
                ),
        );

        if (signatures.length >= threshold) {
            return signatures;
        }

        const canAddApproval =
            this.isOwner(owners, sender) &&
            !tiedConfirmations.some(({ owner }) =>
                addressUtils.isAddressEqual(owner, sender),
            );

        if (!canAddApproval || signatures.length + 1 < threshold) {
            return { result: SafeExecutionResult.AUTHORITY_CHANGED };
        }

        const isSignatureRequired =
            safeTransactionLifecycleUtils.isSignatureRequired({
                confirmations,
                threshold,
                sender,
            });

        if (!isSignatureRequired) {
            return [...signatures, generatePreValidatedSignature(sender)];
        }

        if (
            await this.isContractWallet(sender, networkDefinitions[network].id)
        ) {
            return { result: SafeExecutionResult.CONTRACT_WALLET_UNSUPPORTED };
        }

        const senderSignature =
            await protocolKit.signTypedData(safeTransaction);
        assertWallet();

        return [...signatures, senderSignature];
    };

    private sendExecution = async (
        params: IExecuteSafeTransactionParams,
        data: Hex,
    ): Promise<Hex> => {
        const { network, safeAddress } = params;

        try {
            return await sendTransaction(wagmiConfig, {
                chainId: networkDefinitions[network].id,
                to: safeAddress as Hex,
                data,
                value: BigInt(0),
            });
        } catch (error: unknown) {
            if (
                isUserRejectionError(error) ||
                isKnownPreBroadcastError(error)
            ) {
                throw error;
            }

            throw new SafeExecutionSubmissionError(
                'Safe execution could not be confirmed as broadcast',
                { cause: error },
            );
        }
    };

    private followExecution = async (
        params: IExecuteSafeTransactionParams,
        hash: Hex,
    ): Promise<ISafeExecutionOutcomeReport> => {
        const { network, safeAddress, safeTxHash, onSubmitted } = params;
        const chainId = networkDefinitions[network].id;

        let latestHash = hash;
        const notifySubmitted = (nextHash: Hex): void => {
            latestHash = nextHash;
            try {
                onSubmitted?.(nextHash);
            } catch (error: unknown) {
                monitoringUtils.logError(error, {
                    context: {
                        safeAddress,
                        chainId,
                        safeTxHash,
                        hash: nextHash,
                    },
                });
            }
        };

        notifySubmitted(hash);

        try {
            const receipt: SafeReceiptWithHash =
                await waitForTransactionReceipt(wagmiConfig, {
                    hash,
                    chainId,
                    onReplaced: ({ transactionReceipt }) =>
                        notifySubmitted(
                            this.getReceiptHash(transactionReceipt, latestHash),
                        ),
                }).catch(() =>
                    getTransactionReceipt(wagmiConfig, {
                        hash: latestHash,
                        chainId,
                    }),
                );

            const receiptHash = this.getReceiptHash(receipt, latestHash);
            if (receiptHash !== latestHash) {
                notifySubmitted(receiptHash);
            }

            return await this.settleExecution(params, receipt, receiptHash);
        } catch (cause: unknown) {
            throw new SafeExecutionPendingError(latestHash, { cause });
        }
    };

    /**
     * Reads the outcome from the receipt, and syncs the transaction when its nonce was used up.
     */
    private settleExecution = async (
        params: IResumeSafeExecutionParams | IExecuteSafeTransactionParams,
        receipt: ISafeExecutionReceipt,
        hash: Hex,
    ): Promise<ISafeExecutionOutcomeReport> => {
        const { safeTxHash, safeAddress, verifyEffect } = params;

        const outcome = safeExecutionOutcomeUtils.classify({
            receipt,
            safeTxHash,
            safeAddress,
        });

        const isSuccess = outcome === SafeExecutionOutcome.EXECUTION_SUCCESS;
        const isEffectMissing = isSuccess && verifyEffect?.(receipt) === false;

        if (isSuccess || outcome === SafeExecutionOutcome.EXECUTION_FAILURE) {
            await this.sync(params);
        }

        if (!isSuccess) {
            return { result: SafeExecutionResult.FAILED, hash, outcome };
        }

        return {
            result: isEffectMissing
                ? SafeExecutionResult.EFFECT_MISSING
                : SafeExecutionResult.EXECUTED,
            hash,
            outcome,
        };
    };

    // The wallet can replace an execution, so the hash of its receipt may differ from the one it was sent with.
    private getReceiptHash = (
        receipt: SafeReceiptWithHash,
        fallback: Hex,
    ): Hex => {
        const { transactionHash } = receipt;

        return isHex(transactionHash) && transactionHash.length === 66
            ? transactionHash
            : fallback;
    };

    private isOwner = (owners: string[], address: string): boolean =>
        owners.some((owner) => addressUtils.isAddressEqual(owner, address));

    private isContractWallet = async (
        address: string,
        chainId: number,
    ): Promise<boolean> =>
        safeTransactionUtils.isContractWalletCode(
            await getBytecode(wagmiConfig, {
                address: address as Hex,
                chainId,
            }),
        );
}

export const safeTransactionOperationUtils =
    new SafeTransactionOperationUtils();
