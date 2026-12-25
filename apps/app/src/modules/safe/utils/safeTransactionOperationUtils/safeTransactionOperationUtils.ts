import { addressUtils } from '@aragon/gov-ui-kit';
import type { EthSafeTransaction } from '@safe-global/protocol-kit';
import {
    encodeFunctionData,
    type Hex,
    hexToBool,
    isHex,
    parseAbi,
    parseEventLogs,
} from 'viem';
import {
    call,
    getBytecode,
    getTransactionReceipt,
    sendTransaction,
    waitForTransactionReceipt,
} from 'wagmi/actions';
import { wagmiConfig } from '@/modules/application/constants/wagmi';
import {
    type ISafeMultisigTransaction,
    SafeServiceError,
    safeService,
    safeTransactionService,
} from '@/shared/api/safeService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import type { ITransactionRequest } from '@/shared/utils/transactionUtils';
import {
    type ISafeExecutionReceipt,
    SafeExecutionOutcome,
    safeExecutionOutcomeUtils,
} from '../safeExecutionOutcomeUtils';
import {
    type SafeProtocolKit,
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
    type IFollowSafeExecutionParams,
    type IIsHashApprovedParams,
    type IPreparedSafeTransaction,
    type IPrepareSafeApprovalParams,
    type IPrepareSafeExecutionParams,
    type IPrepareSafeProposalParams,
    type IPrepareSafeRejectionParams,
    type IQueuedSafeTransaction,
    type IReadOwnerAuthorityParams,
    type IResumeSafeExecutionParams,
    type ISafeApprovalReference,
    type ISafeExecutionOutcomeReport,
    type ISafeExecutionRefusal,
    type ISafeOwnerAuthority,
    type ISafeSentExecution,
    type ISafeSettledExecution,
    type ISafeTransactionReference,
    type ISendSafeExecutionParams,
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

const approveHashAbi = parseAbi([
    'function approveHash(bytes32 hashToApprove)',
    'event ApproveHash(bytes32 indexed approvedHash, address indexed owner)',
]);

/**
 * Pause between two checks of a submission without a definitive answer, and the number of checks: about two minutes.
 */
const submissionCheckInterval = 10_000;
const submissionCheckAttempts = 12;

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

        const authority = await this.readAuthority(protocolKit);

        if (!this.isOwner(authority.owners, owner)) {
            throw new SafeOperationError('notOwner');
        }

        return authority;
    };

    /**
     * Whether the address is a contract wallet, which cannot sign like an ordinary account.
     */
    isContractWallet = async (
        address: string,
        chainId: number,
    ): Promise<boolean> =>
        safeTransactionUtils.isContractWalletCode(
            await getBytecode(wagmiConfig, {
                address: address as Hex,
                chainId,
            }),
        );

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
     * Builds a new transaction from calls at the next free nonce of the queue. The service can lag behind the chain, so
     * the nonce is never one the Safe already used.
     * @throws {SafeOperationError} When the wallet is not an owner or the Safe cannot be signed for.
     */
    prepareProposal = async (
        params: IPrepareSafeProposalParams,
    ): Promise<IPreparedSafeTransaction> => {
        const { protocolKit, owner, network, safeAddress, calls } = params;

        const [authority, { nextNonce }] = await Promise.all([
            this.readOwnerAuthority({ protocolKit, owner }),
            safeService.getSafeNextNonce({
                urlParams: { network, address: safeAddress },
            }),
        ]);
        const transaction = await safeProtocolKitUtils.buildTransaction({
            protocolKit,
            calls,
            nonce: Math.max(Number(nextNonce), authority.currentNonce),
            threshold: authority.threshold,
        });

        return this.prepareNewTransaction(protocolKit, authority, transaction);
    };

    /**
     * Builds the rejection of a nonce. A rejection only works on the nonce it rejects, so it never moves to another one.
     * @throws {SafeOperationError} When the Safe already used the nonce, or as for `prepareProposal`.
     */
    prepareRejection = async (
        params: IPrepareSafeRejectionParams,
    ): Promise<IPreparedSafeTransaction> => {
        const { protocolKit, owner, rejectedNonce } = params;

        const authority = await this.readOwnerAuthority({ protocolKit, owner });
        const nonce = Number(rejectedNonce);

        if (nonce < authority.currentNonce) {
            throw new SafeOperationError('notExecutable');
        }

        const transaction =
            await safeProtocolKitUtils.buildRejectionTransaction({
                protocolKit,
                nonce,
                threshold: authority.threshold,
            });

        return this.prepareNewTransaction(protocolKit, authority, transaction);
    };

    /**
     * Reads a queued transaction and checks that it can still be approved.
     * @throws {SafeOperationError} When the transaction was executed, removed or replaced, when its fields do not match
     * its hash, or as for `prepareProposal`.
     */
    prepareApproval = async (
        params: IPrepareSafeApprovalParams,
    ): Promise<IPreparedSafeTransaction> => {
        const { owner } = params;

        const queued = await this.readQueuedTransaction(params);

        if (!this.isOwner(queued.owners, owner)) {
            throw new SafeOperationError('notOwner');
        }

        const confirmations =
            safeTransactionUtils.getCurrentOwnerConfirmations(queued);

        return {
            ...queued,
            isApproved: this.isOwner(
                confirmations.map((confirmation) => confirmation.owner),
                owner,
            ),
        };
    };

    /**
     * Reads a queued transaction and checks that it can be executed now, with the approvals it already has. Any wallet
     * can execute it, so there is no owner to check.
     * @throws {SafeOperationError} When the transaction is not the next one or lacks approvals, or as for
     * `prepareApproval`.
     */
    prepareExecution = async (
        params: IPrepareSafeExecutionParams,
    ): Promise<IQueuedSafeTransaction> => {
        const queued = await this.readQueuedTransaction(params);

        if (
            BigInt(queued.transaction.nonce) !== BigInt(queued.currentNonce) ||
            safeTransactionUtils.countCurrentOwnerApprovals(queued) <
                queued.threshold
        ) {
            throw new SafeOperationError('notExecutable');
        }

        return queued;
    };

    /**
     * Request that approves a transaction onchain, for a contract wallet, which cannot sign a message.
     */
    buildApproveHashRequest = (
        params: Pick<ISafeTransactionReference, 'safeAddress' | 'safeTxHash'>,
    ): ITransactionRequest => {
        const { safeAddress, safeTxHash } = params;

        return {
            to: safeAddress as Hex,
            value: BigInt(0),
            data: encodeFunctionData({
                abi: approveHashAbi,
                functionName: 'approveHash',
                args: [safeTxHash as Hex],
            }),
        };
    };

    /**
     * Whether the Safe recorded the onchain approval of the owner in a mined transaction. A receipt alone does not tell:
     * the wallet may have cancelled the approval, or a contract wallet may have failed to call the Safe.
     */
    isHashApproved = (params: IIsHashApprovedParams): boolean => {
        const { receipt, safeAddress, safeTxHash, owner } = params;

        return parseEventLogs({
            abi: approveHashAbi,
            logs: receipt.logs,
        }).some(
            ({ address, args }) =>
                addressUtils.isAddressEqual(address, safeAddress) &&
                addressUtils.isAddressEqual(args.owner, owner) &&
                isSameHash(args.approvedHash, safeTxHash),
        );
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
        params: ISafeApprovalReference,
    ): Promise<SafeSignatureSubmission> => {
        if (!(await this.isApprovalStored(params))) {
            return SafeSignatureSubmission.UNCERTAIN;
        }

        await this.sync(params);

        return SafeSignatureSubmission.ACCEPTED;
    };

    /**
     * Waits until the service shows an approval: a signature it gave no definitive answer to, or an onchain approval it
     * has yet to index. A check that fails says nothing, so the next one follows.
     */
    waitForSubmission = async (
        params: ISafeApprovalReference,
    ): Promise<SafeSignatureSubmission> => {
        for (let attempt = 0; attempt < submissionCheckAttempts; attempt++) {
            await new Promise((resolve) =>
                setTimeout(resolve, submissionCheckInterval),
            );
            const submission = await this.recheckSubmission(params).catch(
                () => SafeSignatureSubmission.UNCERTAIN,
            );

            if (submission === SafeSignatureSubmission.ACCEPTED) {
                return submission;
            }
        }

        return SafeSignatureSubmission.UNCERTAIN;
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
     * Sends a Safe transaction and follows it: see `send` and `follow`, whose errors it throws.
     */
    execute = async (
        params: IExecuteSafeTransactionParams,
    ): Promise<ISafeExecutionOutcomeReport> => {
        const sent = await this.send(params);

        if ('result' in sent) {
            return sent;
        }

        this.notifySubmitted(params, sent.hash);

        return this.follow({ ...params, hash: sent.hash });
    };

    /**
     * Sends the execution of a Safe transaction with the given confirmations and, where it is needed, the approval of
     * the sender. Any wallet can send it: one that is not an owner only sends the approvals already given.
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
     */
    send = async (
        params: ISendSafeExecutionParams,
    ): Promise<ISafeSentExecution | ISafeExecutionRefusal> => {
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

        const data = (await protocolKit.getEncodedTransaction(
            safeTransaction,
        )) as Hex;
        const canExecute = await this.simulateExecution(params, data);
        const currentNonce = await protocolKit.getNonce();

        // Checked before the simulation, which also fails when the nonce moved.
        if (currentNonce !== safeTransaction.data.nonce) {
            return { result: SafeExecutionResult.NONCE_CHANGED };
        }

        if (!canExecute) {
            return { result: SafeExecutionResult.REJECTED };
        }

        assertWallet();

        return { hash: await this.sendExecution(params, data) };
    };

    /**
     * Waits for the receipt of an execution sent before, also when the wallet replaces it, and reports what happened.
     * @throws {SafeExecutionPendingError} When its outcome is not known yet.
     */
    follow = async (
        params: IFollowSafeExecutionParams,
    ): Promise<ISafeSettledExecution> => {
        const { network, hash } = params;
        const chainId = networkDefinitions[network].id;

        let latestHash = hash;
        const handleReplaced = (nextHash: Hex): void => {
            latestHash = nextHash;
            this.notifySubmitted(params, nextHash);
        };

        try {
            const receipt: SafeReceiptWithHash =
                await waitForTransactionReceipt(wagmiConfig, {
                    hash,
                    chainId,
                    onReplaced: ({ transactionReceipt }) =>
                        handleReplaced(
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
                handleReplaced(receiptHash);
            }

            return this.settleExecution(params, receipt, receiptHash);
        } catch (cause: unknown) {
            throw new SafeExecutionPendingError(latestHash, { cause });
        }
    };

    /**
     * Reports the outcome of an execution sent before. It only reads, and never sends another one.
     * @throws {SafeExecutionPendingError} When its outcome is not known yet.
     */
    resume = async (
        params: IResumeSafeExecutionParams,
    ): Promise<ISafeSettledExecution> => {
        const { hash, network } = params;

        try {
            const receipt = await getTransactionReceipt(wagmiConfig, {
                hash,
                chainId: networkDefinitions[network].id,
            });

            return this.settleExecution(
                params,
                receipt,
                this.getReceiptHash(receipt, hash),
            );
        } catch (cause: unknown) {
            throw new SafeExecutionPendingError(hash, { cause });
        }
    };

    private readAuthority = async (
        protocolKit: SafeProtocolKit,
    ): Promise<ISafeOwnerAuthority> => {
        const [owners, threshold, currentNonce] = await Promise.all([
            protocolKit.getOwners(),
            protocolKit.getThreshold(),
            protocolKit.getNonce(),
        ]);

        if (!safeTransactionUtils.hasValidThreshold({ threshold, owners })) {
            throw new SafeOperationError('invalidThreshold');
        }

        return { owners, threshold, currentNonce };
    };

    /**
     * Reads a transaction of the queue, whose nonce is still free, with the state of the Safe.
     */
    private readQueuedTransaction = async (
        params: IPrepareSafeExecutionParams,
    ): Promise<IQueuedSafeTransaction> => {
        const { protocolKit, network, safeAddress, safeTxHash } = params;

        const [authority, transaction] = await Promise.all([
            this.readAuthority(protocolKit),
            safeTransactionLookupUtils.findTransaction({
                network,
                address: safeAddress,
                safeTxHash,
            }),
        ]);

        if (
            transaction == null ||
            transaction.isExecuted ||
            BigInt(transaction.nonce) < BigInt(authority.currentNonce)
        ) {
            throw new SafeOperationError('notExecutable');
        }

        const safeTransaction = await this.buildSafeTransaction({
            protocolKit,
            transaction,
            expectedSafeTxHash: safeTxHash,
        });

        return { ...authority, transaction, safeTransaction };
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
     * Completes a transaction just built, which nobody has approved yet.
     */
    private prepareNewTransaction = async (
        protocolKit: SafeProtocolKit,
        authority: ISafeOwnerAuthority,
        transaction: ISafeMultisigTransaction,
    ): Promise<IPreparedSafeTransaction> => ({
        ...authority,
        transaction,
        safeTransaction: await this.buildSafeTransaction({
            protocolKit,
            transaction,
            expectedSafeTxHash: transaction.safeTxHash,
        }),
        isApproved: false,
    });

    /**
     * Whether the service holds the transaction with the approval of the owner. A signature has to be the exact one
     * submitted, not any confirmation of the owner: only that proves the submission landed.
     */
    private isApprovalStored = async (
        params: ISafeApprovalReference,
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
                    (signature == null ||
                        isSameHash(confirmation.signature, signature)),
            ) === true
        );
    };

    /**
     * Signatures the execution is sent with, the first of them always tied to the hash: see `send`.
     */
    private collectSignatures = async (
        params: ISendSafeExecutionParams,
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

    /**
     * Whether the Safe runs exactly this execution when the sender sends it; false also when the network does not
     * answer. `isValidTransaction` of the protocol kit does not tell: it adds the approval of the sender and the onchain
     * ones to a copy, where they can replace a signature that no longer passes.
     */
    private simulateExecution = async (
        params: ISendSafeExecutionParams,
        data: Hex,
    ): Promise<boolean> => {
        const { network, safeAddress, sender } = params;

        try {
            const { data: isSuccess } = await call(wagmiConfig, {
                chainId: networkDefinitions[network].id,
                account: sender as Hex,
                to: safeAddress as Hex,
                data,
            });

            return isSuccess != null && hexToBool(isSuccess);
        } catch {
            return false;
        }
    };

    private sendExecution = async (
        params: ISendSafeExecutionParams,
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

    // A hash that could not be registered must not stop the execution from being followed.
    private notifySubmitted = (
        params: Omit<IFollowSafeExecutionParams, 'hash'>,
        hash: Hex,
    ): void => {
        const { network, safeAddress, safeTxHash, onSubmitted } = params;

        try {
            onSubmitted?.(hash);
        } catch (error: unknown) {
            monitoringUtils.logError(error, {
                context: {
                    safeAddress,
                    chainId: networkDefinitions[network].id,
                    safeTxHash,
                    hash,
                },
            });
        }
    };

    /**
     * Reads the outcome from the receipt. The transaction is not synced: the backend indexes the execution on its own,
     * and a sync before that would drop the queued row from the workspace lists with no executed row to replace it.
     */
    private settleExecution = (
        params: IResumeSafeExecutionParams,
        receipt: ISafeExecutionReceipt,
        hash: Hex,
    ): ISafeSettledExecution => {
        const { safeTxHash, safeAddress, verifyEffect } = params;

        const outcome = safeExecutionOutcomeUtils.classify({
            receipt,
            safeTxHash,
            safeAddress,
        });

        const isSuccess = outcome === SafeExecutionOutcome.EXECUTION_SUCCESS;
        const isEffectMissing = isSuccess && verifyEffect?.(receipt) === false;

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
}

export const safeTransactionOperationUtils =
    new SafeTransactionOperationUtils();
