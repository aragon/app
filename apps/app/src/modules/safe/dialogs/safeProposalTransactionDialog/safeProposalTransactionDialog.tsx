'use client';

import {
    AlertCard,
    addressUtils,
    Dialog,
    IconType,
    invariant,
    StateSkeletonBar,
} from '@aragon/gov-ui-kit';
import type Safe from '@safe-global/protocol-kit';
import type { EthSafeTransaction } from '@safe-global/protocol-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type Hex, isHex, numberToHex, pad, toEventSelector } from 'viem';
import { getConnection, watchConnection } from 'wagmi/actions';
import { wagmiConfig } from '@/modules/application/constants/wagmi';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { GovernanceServiceKey } from '@/modules/governance/api/governanceService';
import { proposalUrlUtils } from '@/modules/governance/utils/proposalUrlUtils';
import {
    type SafeTransactionAnalyticsStep,
    useSafeTransactionAnalytics,
} from '@/modules/safe/hooks/useSafeTransactionAnalytics';
import { SafeExecutionOutcome } from '@/modules/safe/utils/safeExecutionOutcomeUtils';
import {
    SafeProtocolKitError,
    safeProtocolKitUtils,
} from '@/modules/safe/utils/safeProtocolKitUtils';
import {
    SafeBatchStatus,
    safeTransactionEnvelopeUtils,
} from '@/modules/safe/utils/safeTransactionEnvelopeUtils';
import { safeTransactionLifecycleUtils } from '@/modules/safe/utils/safeTransactionLifecycleUtils';
import { safeTransactionLookupUtils } from '@/modules/safe/utils/safeTransactionLookupUtils';
import {
    type ISafeExecutionOutcomeReport,
    type ISafeExecutionRefusal,
    SafeExecutionPendingError,
    SafeExecutionResult,
    SafeExecutionSubmissionError,
    safeTransactionOperationUtils,
} from '@/modules/safe/utils/safeTransactionOperationUtils';
import { safeMultisigTransactionUtils } from '@/plugins/safeMultisigPlugin/utils/safeMultisigTransactionUtils';
import type { ISppProposal, ISppStage } from '@/plugins/sppPlugin/types';
import { SppProposalType } from '@/plugins/sppPlugin/types';
import { useDao } from '@/shared/api/daoService';
import type {
    ISafeConfirmation,
    ISafeMultisigTransaction,
} from '@/shared/api/safeService';
import {
    SafeServiceError,
    safeService,
    useConfirmSafeTransaction,
    useProposeSafeTransaction,
} from '@/shared/api/safeService';
import { TransactionType } from '@/shared/api/transactionService';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import {
    type ITransactionDialogStep,
    TransactionDialog,
    TransactionDialogStep,
} from '@/shared/components/transactionDialog';
import { transactionDialogUtils } from '@/shared/components/transactionDialog/transactionDialogUtils';
import type { ITransactionStatusStepMeta } from '@/shared/components/transactionStatus';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { useNetworkSwitch } from '@/shared/hooks/useNetworkSwitch';
import { useStepper } from '@/shared/hooks/useStepper';
import { pendingTransactionManager } from '@/shared/utils/pendingTransactionManager';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { SafeTransactionReviewContent } from '../../components/safeTransactionReviewContent';
import {
    type ISafeRecoveryContext,
    parseSafeRecoveryContext,
} from './safeRecoveryContext';

/** Proposal identity and caller callbacks for the reviewed Safe transaction flow. */
export interface ISafeProposalTransactionDialogParams {
    daoId: string;
    proposal: ISppProposal;
    externalAddress: string;
    stage: ISppStage;
    isVeto: boolean;
    bundleExecution: boolean;
    intentId: string;
    pendingTransaction?: ISafeMultisigTransaction;
    /** Called only after execution is verified and the backend has indexed the report. */
    onExecuted?: (hash: Hex) => void;
    onSafeStateChange?: () => void | Promise<void>;
}

/** Dialog-provider location containing the Safe proposal flow parameters. */
export interface ISafeProposalTransactionDialogProps
    extends IDialogComponentProps<ISafeProposalTransactionDialogParams> {}

interface IPreparedReport {
    transaction: ISafeMultisigTransaction;
    isNew: boolean;
    landsOnCurrentNonce: boolean;
    bundleExecution: boolean;
    ownerAddress: string;
    walletRevision: number;
    safeVersion?: string | null;
}

type SafeSignature = Awaited<ReturnType<Safe['signTypedData']>>;

interface IExecutionContext {
    protocolKit: Safe;
    safeTransaction: EthSafeTransaction;
    safeTxHash: Hex;
    confirmations: ISafeConfirmation[];
    landsOnCurrentNonce: boolean;
    transaction: ISafeMultisigTransaction;
    isNew: boolean;
}

type SafeStep = 'PREPARE_REVIEW' | 'SIGN_SUBMIT' | 'EXECUTE';
type NumberedSafeStep = Exclude<SafeStep, 'PREPARE_REVIEW'>;
type ExecutionPhase = 'wallet' | 'confirming' | 'verifying';

type RecoveryState =
    | { status: 'none' }
    | { status: 'invalid'; message: string }
    | {
          status: 'valid';
          hash?: Hex;
          submittedAt: number;
          context: ISafeRecoveryContext;
      };

type SafePlan = NumberedSafeStep[];
const proposalResultReportedTopic = toEventSelector(
    'ProposalResultReported(uint256,uint16,address)',
);
const intentType = 'SAFE_PROPOSAL_RESULT';
const translationKey = 'app.plugins.safeMultisig.safeMultisigSubmitVote';
const dialogTranslationKey = 'app.safe.safeProposalTransactionDialog';

/** Texts of an execution that was not sent. */
const executionRefusalKeys: Record<ISafeExecutionRefusal['result'], string> = {
    [SafeExecutionResult.AUTHORITY_CHANGED]: 'authorityChanged',
    [SafeExecutionResult.NONCE_CHANGED]: 'replaced',
    [SafeExecutionResult.CONTRACT_WALLET_UNSUPPORTED]:
        'contractWalletUnsupported',
    [SafeExecutionResult.REJECTED]: 'executionRejected',
};

const isObject = (value: unknown): value is object =>
    value != null && typeof value === 'object';

const errorMessage = (error: unknown): string => {
    if (
        isObject(error) &&
        'message' in error &&
        typeof error.message === 'string'
    ) {
        return error.message;
    }
    return String(error);
};

const isWalletRejection = (error: unknown): boolean => {
    const message = errorMessage(error).toLowerCase();
    return (
        message.includes('user rejected') ||
        message.includes('user denied') ||
        message.includes('rejected the request')
    );
};

const hasOwnerSignature = (
    transaction: ISafeMultisigTransaction,
    owner: string,
    expectedSignature?: string,
): boolean =>
    transaction.confirmations.some(
        (confirmation) =>
            addressUtils.isAddressEqual(confirmation.owner, owner) &&
            isHex(confirmation.signature) &&
            (confirmation.signatureType === 'CONTRACT_SIGNATURE' ||
                confirmation.signature.length === 132) &&
            (expectedSignature == null ||
                confirmation.signature.toLowerCase() ===
                    expectedSignature.toLowerCase()),
    );

const resolveReviewIntent = (params: {
    transaction: ISafeMultisigTransaction;
    pluginAddress: string;
    proposalId: string;
    stageId: number;
    isVeto: boolean;
}): string => {
    const report = safeMultisigTransactionUtils.findProposalResultReport({
        transaction: params.transaction,
        pluginAddress: params.pluginAddress,
        proposalId: params.proposalId,
        stageId: params.stageId,
    });
    const expectedResult = params.isVeto
        ? SppProposalType.VETO
        : SppProposalType.APPROVAL;

    if (report == null) {
        return 'unrecognised';
    }
    if (report.resultType !== expectedResult) {
        return 'oppositeResult';
    }
    if (report.tryAdvance) {
        return 'advancesStage';
    }
    if (params.transaction.operation !== 0) {
        return 'delegateCall';
    }
    if (params.transaction.value !== '0') {
        return 'carriesValue';
    }
    if (
        safeTransactionEnvelopeUtils.inspectBatch(params.transaction.data)
            .status !== SafeBatchStatus.NOT_A_BATCH
    ) {
        return 'batched';
    }
    return 'reportOnly';
};

const resolveCostNote = (prepared: IPreparedReport, owner: string): string => {
    const { transaction } = prepared;
    const ownerSignatureOwed =
        transaction.confirmations.length < transaction.confirmationsRequired &&
        !hasOwnerSignature(transaction, owner);
    const reachesThreshold =
        transaction.confirmations.length >= transaction.confirmationsRequired ||
        transaction.confirmations.length + (ownerSignatureOwed ? 1 : 0) >=
            transaction.confirmationsRequired;
    const executes =
        prepared.bundleExecution &&
        prepared.landsOnCurrentNonce &&
        reachesThreshold;

    if (!executes) {
        return 'gasless';
    }
    if (
        safeTransactionLifecycleUtils.isSignatureRequired({
            confirmations: transaction.confirmations,
            threshold: transaction.confirmationsRequired,
            sender: owner,
        })
    ) {
        return 'signedExecution';
    }
    return ownerSignatureOwed ? 'bundledExecution' : 'executionOnly';
};

const recoveryTransaction = (
    context: ISafeRecoveryContext,
    submittedAt: number,
): ISafeMultisigTransaction => ({
    ...context.reviewedTx,
    operation: context.reviewedTx.operation === 1 ? 1 : 0,
    safeTxHash: context.safeTxHash,
    from: null,
    confirmations: [],
    confirmationsRequired: 1,
    signatures: null,
    submissionDate: new Date(submittedAt).toISOString(),
    isExecuted: false,
    isSuccessful: null,
});
const getSafePlan = (params: {
    transaction: ISafeMultisigTransaction;
    owner: string;
    signatureCount: number;
    ownerSigned: boolean;
    landsOnCurrentNonce: boolean;
    bundleExecution: boolean;
}): SafePlan => {
    const {
        transaction,
        owner,
        signatureCount,
        ownerSigned: hasOwnerSignedSignature,
        landsOnCurrentNonce,
        bundleExecution,
    } = params;
    const ownerSigned =
        hasOwnerSignedSignature || hasOwnerSignature(transaction, owner);
    const enoughSignatures =
        signatureCount >= transaction.confirmationsRequired;
    // The execution carries the approval of the sender, so it needs no separate signing step when that approval
    // reaches the threshold.
    const reachesThresholdWithSender =
        enoughSignatures ||
        (!ownerSigned &&
            signatureCount + 1 >= transaction.confirmationsRequired);
    const canExecute =
        bundleExecution && landsOnCurrentNonce && reachesThresholdWithSender;
    const needsSignature = !ownerSigned && !canExecute;

    return [
        ...(needsSignature ? (['SIGN_SUBMIT'] as const) : []),
        ...(canExecute ? (['EXECUTE'] as const) : []),
    ];
};
/**
 * Why a signing attempt needs no signature of the owner, as analytics report it: the owner signed already, the
 * quorum is there, or the execution carries the owner's approval.
 */
const getSignNotNeededStatus = (params: {
    ownerSigned: boolean;
    signatureCount: number;
    confirmationsRequired: number;
}): string => {
    if (params.ownerSigned) {
        return 'already_confirmed';
    }
    return params.signatureCount >= params.confirmationsRequired
        ? 'threshold_reached'
        : 'executor_approval';
};
const applyAuthority = (
    transaction: ISafeMultisigTransaction,
    owners: string[],
    threshold: number,
): ISafeMultisigTransaction => {
    const seen = new Set<string>();
    return {
        ...transaction,
        confirmationsRequired: threshold,
        confirmations: transaction.confirmations.filter(({ owner }) => {
            const key = owner.toLowerCase();
            if (
                seen.has(key) ||
                !owners.some((current) =>
                    addressUtils.isAddressEqual(current, owner),
                )
            ) {
                return false;
            }
            seen.add(key);
            return true;
        }),
    };
};

/** Adds a signature the service accepted but does not show yet. */
const addConfirmation = (
    confirmations: ISafeConfirmation[],
    { signer, data }: SafeSignature,
) => {
    if (
        !confirmations.some(({ owner }) =>
            addressUtils.isAddressEqual(owner, signer),
        )
    ) {
        confirmations.push({
            owner: signer,
            signature: data,
            submissionDate: new Date().toISOString(),
        });
    }
};

/** Reviews, signs, submits, executes, and recovers a Safe proposal result in one transaction dialog. */
export const SafeProposalTransactionDialog: React.FC<
    ISafeProposalTransactionDialogProps
> = ({ location }) => {
    invariant(
        location.params != null,
        'SafeProposalTransactionDialog: required parameters must be set.',
    );
    const {
        daoId,
        proposal,
        externalAddress,
        stage,
        isVeto,
        bundleExecution,
        intentId,
        pendingTransaction,
        onExecuted,
        onSafeStateChange,
    } = location.params;
    const network = proposal.network;
    const { t } = useTranslations();
    const route = useDaoRoute();
    const { close } = useDialogContext();
    const { data: dao } = useDao({ urlParams: { id: daoId } });
    const queryClient = useQueryClient();
    const { id: requiredChainId } = networkDefinitions[network];
    const { withNetworkSwitch } = useNetworkSwitch({ network });
    const { isConnecting, isReconnecting } = useWalletAccount();
    const walletPending = isConnecting || isReconnecting;
    const { mutateAsync: proposeTransaction } = useProposeSafeTransaction();
    const { mutateAsync: confirmTransaction } = useConfirmSafeTransaction();
    const analytics = useSafeTransactionAnalytics();
    const stepper = useStepper<
        ITransactionStatusStepMeta,
        SafeStep | TransactionDialogStep
    >({
        initialActiveStep: 'SIGN_SUBMIT',
    });
    const [prepared, setPrepared] = useState<IPreparedReport>();
    const [plan, setPlan] = useState<SafePlan>();
    const [isPreparing, setIsPreparing] = useState(true);
    const [prepareError, setPrepareError] = useState<string>();
    const preparationStartedRef = useRef(false);
    const pendingSignatureRef = useRef<SafeSignature | undefined>(undefined);
    const [flowStep, setFlowStep] = useState<NumberedSafeStep>();
    const [workingStep, setWorkingStep] = useState<SafeStep>();
    const [actionStarted, setActionStarted] = useState(false);
    const [signSubmitPhase, setSignSubmitPhase] = useState<
        'signing' | 'submitting' | 'reconciling'
    >('reconciling');
    const [errorStep, setErrorStep] = useState<SafeStep>();
    const [errorLabel, setErrorLabel] = useState<string>();
    const [reviewGateBlocked, setReviewGateBlocked] = useState(true);
    const [signatureNotNeeded, setSignatureNotNeeded] = useState(false);
    const [planDiverged, setPlanDiverged] = useState(false);
    const [isComplete, setIsComplete] = useState(false);
    const [executionSucceeded, setExecutionSucceeded] = useState(false);
    const [executedHash, setExecutedHash] = useState<Hex>();
    const [indexingComplete, setIndexingComplete] = useState(false);
    const [terminalFailure, setTerminalFailure] = useState(false);
    const [recoveryPending, setRecoveryPending] = useState(false);
    const [submittedHash, setSubmittedHash] = useState<Hex>();
    const [executionPhase, setExecutionPhase] =
        useState<ExecutionPhase>('wallet');
    const submittedHashRef = useRef<Hex | undefined>(undefined);
    const executedHashRef = useRef<Hex | undefined>(undefined);
    const indexedHandoffRef = useRef(false);
    const serviceAcceptedHashRef = useRef<string | undefined>(undefined);
    const serviceWriteUncertainRef = useRef(false);
    const walletRevisionRef = useRef(0);
    const reviewSeedRef = useRef(pendingTransaction);
    const [walletChanged, setWalletChanged] = useState(false);
    const [retryAt, setRetryAt] = useState<number>();
    const intentScope = `${daoId}:${network}:${externalAddress.toLowerCase()}:${proposal.id}`;

    useEffect(
        () =>
            watchConnection(wagmiConfig, {
                onChange: (current, previous) => {
                    if (
                        current.address !== previous.address ||
                        current.chainId !== previous.chainId
                    ) {
                        walletRevisionRef.current += 1;
                        setWalletChanged(true);
                    }
                },
            }),
        [],
    );

    useEffect(() => {
        if (retryAt == null) {
            return;
        }
        const timeout = setTimeout(
            () => setRetryAt(undefined),
            Math.max(0, retryAt - Date.now()),
        );
        return () => clearTimeout(timeout);
    }, [retryAt]);

    const recoveryState = useMemo<RecoveryState>(() => {
        const stored = pendingTransactionManager.get(intentId);
        if (stored == null) {
            return { status: 'none' };
        }
        if (stored.recovery == null) {
            return {
                status: 'invalid',
                message: t(`${translationKey}.recoveryContextMissing`),
            };
        }
        const context = parseSafeRecoveryContext(stored.recovery);
        if (
            context == null ||
            stored.chainId !== context.chainId ||
            context.safeAddress.toLowerCase() !==
                externalAddress.toLowerCase() ||
            context.chainId !== requiredChainId ||
            context.proposal.proposalId !== proposal.id ||
            !addressUtils.isAddressEqual(
                context.proposal.pluginAddress,
                proposal.pluginAddress,
            ) ||
            context.proposal.stageIndex !== stage.stageIndex
        ) {
            return {
                status: 'invalid',
                message: t(`${translationKey}.recoveryContextMismatch`),
            };
        }
        return {
            status: 'valid',
            hash: stored.hash,
            submittedAt: stored.submittedAt ?? Date.now(),
            context,
        };
    }, [
        externalAddress,
        intentId,
        proposal.id,
        proposal.pluginAddress,
        requiredChainId,
        stage.stageIndex,
        t,
    ]);
    const reviewIntent =
        prepared == null
            ? undefined
            : t(
                  `${translationKey}.review.${resolveReviewIntent({
                      transaction: prepared.transaction,
                      pluginAddress: proposal.pluginAddress,
                      proposalId: proposal.proposalIndex,
                      stageId: stage.stageIndex,
                      isVeto,
                  })}`,
                  { proposal: proposal.title },
              );
    const reviewCostNote =
        prepared == null
            ? undefined
            : t(
                  `${translationKey}.review.${resolveCostNote(
                      prepared,
                      prepared.ownerAddress,
                  )}`,
              );

    const proposalUrl = proposalUrlUtils.getProposalUrl(route, proposal, dao);
    // Safe transaction under review, read by `track` without changing its identity.
    const safeTxHashRef = useRef<string>(undefined);
    safeTxHashRef.current = prepared?.transaction.safeTxHash;
    const track = useCallback(
        (
            event:
                | 'transaction_start'
                | 'transaction_stage'
                | 'transaction_end'
                | 'transaction_failed',
            status?: string,
        ) => {
            plausibleAnalyticsUtils.track(
                event,
                {
                    flow: 'safe_proposal_result',
                    network,
                    status,
                    proposalStage: stage.stageIndex,
                },
                plausibleAnalyticsUtils.getPrivateProps({
                    network,
                    address: externalAddress,
                    safeTxHash:
                        serviceAcceptedHashRef.current ?? safeTxHashRef.current,
                    transactionHash:
                        executedHashRef.current ?? submittedHashRef.current,
                }),
            );
        },
        [externalAddress, network, stage.stageIndex],
    );
    // The Safe and the transaction under review, sent with the signature and execution events.
    const getTransactionPrivateProps = useCallback(
        (safeTxHash: string) =>
            plausibleAnalyticsUtils.getPrivateProps({
                network,
                address: externalAddress,
                safeTxHash,
            }),
        [externalAddress, network],
    );

    const fail = useCallback(
        (step: SafeStep, error: unknown, message = errorMessage(error)) => {
            if (
                SafeServiceError.isRateLimitedError(error) &&
                error.retryAfter != null &&
                Number.isFinite(error.retryAfter) &&
                error.retryAfter > 0
            ) {
                setRetryAt(Date.now() + error.retryAfter * 1000);
            }
            setWorkingStep(undefined);
            setErrorStep(step);
            setErrorLabel(message);
            track('transaction_failed', step);
            transactionDialogUtils.monitorTransactionError(error, {
                flow: 'safe_proposal_result',
                step,
                network,
            });
        },
        [network, track],
    );

    const clearError = useCallback(() => {
        setErrorStep(undefined);
        setErrorLabel(undefined);
    }, []);

    const assertWallet = useCallback(
        (owner: string, revision: number) => {
            const connection = getConnection(wagmiConfig);
            if (
                walletRevisionRef.current !== revision ||
                connection.address == null ||
                !addressUtils.isAddressEqual(connection.address, owner)
            ) {
                throw new Error(t(`${translationKey}.walletChanged`));
            }
            if (connection.chainId !== requiredChainId) {
                throw new Error(t(`${translationKey}.networkChanged`));
            }
        },
        [requiredChainId, t],
    );

    // Owner and chain are asserted by `assertWallet` before every use, so a failure to build the kit is the provider's.
    const getProtocolKit = useCallback(
        async (owner: string) => {
            try {
                return await safeProtocolKitUtils.initForOwner({
                    owner,
                    chainId: requiredChainId,
                    safeAddress: externalAddress,
                });
            } catch (reason: unknown) {
                if (reason instanceof SafeProtocolKitError) {
                    throw new Error(
                        t(`${translationKey}.providerUnavailable`),
                        {
                            cause: reason,
                        },
                    );
                }

                throw reason;
            }
        },
        [externalAddress, requiredChainId, t],
    );

    const buildFreshContext = useCallback(
        async (report: IPreparedReport): Promise<IExecutionContext> => {
            assertWallet(report.ownerAddress, report.walletRevision);
            let transaction = report.transaction;
            let isNew = report.isNew;
            if (!isNew || serviceAcceptedHashRef.current != null) {
                const exact = await safeTransactionLookupUtils.findTransaction({
                    network,
                    address: externalAddress,
                    safeTxHash: transaction.safeTxHash,
                });
                if (exact == null) {
                    if (
                        serviceAcceptedHashRef.current?.toLowerCase() !==
                        transaction.safeTxHash.toLowerCase()
                    ) {
                        throw new Error(
                            t(`${translationKey}.reportUnavailable`),
                        );
                    }
                } else {
                    transaction = exact;
                }
                isNew = false;
            }
            const nextNonce = await safeService.getSafeNextNonce({
                urlParams: { network, address: externalAddress },
            });
            if (BigInt(nextNonce.currentNonce) > BigInt(transaction.nonce)) {
                throw new Error(
                    t(
                        `${translationKey}.${isNew ? 'nonceConsumed' : 'replaced'}`,
                    ),
                );
            }
            if (
                isNew &&
                BigInt(nextNonce.nextNonce) !== BigInt(transaction.nonce)
            ) {
                throw new Error(t(`${translationKey}.nonceContested`));
            }
            const { EthSafeTransaction } = await import(
                '@safe-global/protocol-kit'
            );
            const protocolKit = await getProtocolKit(report.ownerAddress);
            const [owners, threshold] = await Promise.all([
                protocolKit.getOwners(),
                protocolKit.getThreshold(),
            ]);
            if (
                !owners.some((owner) =>
                    addressUtils.isAddressEqual(owner, report.ownerAddress),
                )
            ) {
                throw new Error(t(`${translationKey}.authorityChanged`));
            }
            transaction = applyAuthority(transaction, owners, threshold);
            const envelope =
                safeTransactionEnvelopeUtils.getEnvelope(transaction);
            const safeTransaction = new EthSafeTransaction({
                ...envelope,
                nonce: Number(envelope.nonce),
            });
            const safeTxHash = (await protocolKit.getTransactionHash(
                safeTransaction,
            )) as Hex;
            if (
                safeTxHash.toLowerCase() !==
                    transaction.safeTxHash.toLowerCase() ||
                safeTxHash.toLowerCase() !==
                    report.transaction.safeTxHash.toLowerCase()
            ) {
                throw new Error(t(`${translationKey}.hashMismatch`));
            }
            const confirmations = [...transaction.confirmations];
            const acceptedSignature = pendingSignatureRef.current;
            if (
                acceptedSignature != null &&
                serviceAcceptedHashRef.current?.toLowerCase() ===
                    safeTxHash.toLowerCase()
            ) {
                addConfirmation(confirmations, acceptedSignature);
            }
            assertWallet(report.ownerAddress, report.walletRevision);
            return {
                protocolKit,
                safeTransaction,
                safeTxHash,
                confirmations,
                landsOnCurrentNonce:
                    BigInt(transaction.nonce) ===
                    BigInt(nextNonce.currentNonce),
                transaction,
                isNew,
            };
        },
        [assertWallet, externalAddress, getProtocolKit, network, t],
    );

    const prepare = useCallback(async () => {
        const walletAddress = getConnection(wagmiConfig).address;
        const walletRevision = walletRevisionRef.current;
        if (recoveryState.status === 'invalid') {
            throw new Error(recoveryState.message);
        }
        if (recoveryState.status === 'valid') {
            const transaction = recoveryTransaction(
                recoveryState.context,
                recoveryState.submittedAt,
            );
            setPrepared({
                transaction,
                isNew: false,
                landsOnCurrentNonce: false,
                bundleExecution: true,
                ownerAddress: walletAddress ?? externalAddress,
                walletRevision,
            });
            setPlan(['EXECUTE']);
            setActionStarted(true);
            submittedHashRef.current = recoveryState.hash;
            setSubmittedHash(recoveryState.hash);
            setRecoveryPending(true);
            setFlowStep('EXECUTE');
            return;
        }
        if (walletAddress == null) {
            throw new Error(t(`${translationKey}.walletChanged`));
        }
        assertWallet(walletAddress, walletRevision);
        const currentSafeInfo = await safeService.getSafeInfo({
            urlParams: { network, address: externalAddress },
        });
        if (
            !currentSafeInfo.owners.some((owner) =>
                addressUtils.isAddressEqual(owner, walletAddress),
            )
        ) {
            throw new Error(t(`${translationKey}.authorityChanged`));
        }
        const canSign = await safeTransactionOperationUtils.canSign({
            owner: walletAddress,
            safeVersion: currentSafeInfo.version,
            chainId: requiredChainId,
        });
        if (!canSign) {
            throw new Error(t(`${translationKey}.unsupportedContractOwner`));
        }
        const nextNonce = await safeService.getSafeNextNonce({
            urlParams: { network, address: externalAddress },
        });
        let transaction = reviewSeedRef.current;
        const isNew = transaction == null;
        if (transaction != null) {
            const exact = await safeTransactionLookupUtils.findTransaction({
                network,
                address: externalAddress,
                safeTxHash: transaction.safeTxHash,
            });
            if (exact == null) {
                throw new Error(t(`${translationKey}.reportUnavailable`));
            }
            transaction = exact;
        } else {
            const protocolKit = await getProtocolKit(walletAddress);
            const reportData =
                safeMultisigTransactionUtils.buildReportProposalResultData({
                    proposalId: proposal.proposalIndex,
                    stageId: stage.stageIndex,
                    resultType: isVeto
                        ? SppProposalType.VETO
                        : SppProposalType.APPROVAL,
                });
            transaction = await safeProtocolKitUtils.buildTransaction({
                protocolKit,
                calls: [
                    {
                        to: proposal.pluginAddress,
                        value: '0',
                        data: reportData,
                    },
                ],
                nonce: Number(nextNonce.nextNonce),
                threshold: currentSafeInfo.threshold,
                proposer: walletAddress,
            });
        }
        assertWallet(walletAddress, walletRevision);
        const normalizedTransaction = applyAuthority(
            transaction,
            currentSafeInfo.owners,
            currentSafeInfo.threshold,
        );
        const landsOnCurrentNonce =
            BigInt(normalizedTransaction.nonce) ===
            BigInt(nextNonce.currentNonce);
        const preparedReport: IPreparedReport = {
            transaction: normalizedTransaction,
            isNew,
            landsOnCurrentNonce,
            bundleExecution,
            ownerAddress: walletAddress,
            walletRevision,
            safeVersion: currentSafeInfo.version,
        };
        setWalletChanged(false);
        setPrepared(preparedReport);
        const nextPlan = getSafePlan({
            transaction: normalizedTransaction,
            owner: walletAddress,
            signatureCount: normalizedTransaction.confirmations.length,
            ownerSigned: false,
            landsOnCurrentNonce,
            bundleExecution,
        });
        setPlan(nextPlan);
        setFlowStep(nextPlan[0]);
        if (nextPlan.length === 0) {
            setIsComplete(true);
        }
    }, [
        assertWallet,
        bundleExecution,
        externalAddress,
        getProtocolKit,
        network,
        proposal.pluginAddress,
        proposal.proposalIndex,
        recoveryState,
        requiredChainId,
        stage.stageIndex,
        t,
        isVeto,
    ]);
    const handlePreparationError = useCallback(
        (error: unknown) => {
            setPrepareError(errorMessage(error));
            fail('PREPARE_REVIEW', error);
        },
        [fail],
    );

    const runPreparation = useCallback(() => {
        clearError();
        setPrepareError(undefined);
        setIsPreparing(true);
        track('transaction_start', 'prepare');
        const run = () => {
            void prepare()
                .catch(handlePreparationError)
                .finally(() => setIsPreparing(false));
        };
        if (recoveryState.status === 'none') {
            withNetworkSwitch(run, (switchError) => {
                handlePreparationError(switchError);
                setIsPreparing(false);
            });
        } else {
            run();
        }
    }, [
        clearError,
        handlePreparationError,
        prepare,
        recoveryState.status,
        track,
        withNetworkSwitch,
    ]);

    useEffect(() => {
        if (
            preparationStartedRef.current ||
            (walletPending && recoveryState.status === 'none')
        ) {
            return;
        }
        preparationStartedRef.current = true;
        runPreparation();
    }, [recoveryState.status, runPreparation, walletPending]);

    const reconcile = useCallback(
        (safeTxHash: string) =>
            safeTransactionLookupUtils.findTransaction({
                network,
                address: externalAddress,
                safeTxHash,
            }),
        [externalAddress, network],
    );

    const refreshAfterAccepted = useCallback(() => {
        void Promise.resolve()
            .then(() => onSafeStateChange?.())
            .catch(() => undefined);
    }, [onSafeStateChange]);

    const handleSignSubmit = useCallback(async () => {
        if (prepared == null || reviewGateBlocked || recoveryPending) {
            return;
        }
        setActionStarted(true);
        clearError();
        track('transaction_stage', 'sign');
        // A signature sent without a definitive answer keeps its attempt open until the service shows it.
        const continuesUncertain =
            serviceWriteUncertainRef.current &&
            analytics.isPending('safe_transaction_sign');
        if (!continuesUncertain) {
            // The confirmations of the reviewed transaction, before this one.
            analytics.start(
                'safe_transaction_sign',
                {
                    network,
                    confirmations: prepared.transaction.confirmations.length,
                    confirmationsRequired:
                        prepared.transaction.confirmationsRequired,
                },
                getTransactionPrivateProps(prepared.transaction.safeTxHash),
            );
        }
        let signStep: SafeTransactionAnalyticsStep = 'check';
        let hasSubmitted = continuesUncertain;
        setWorkingStep('SIGN_SUBMIT');
        setSignSubmitPhase('reconciling');
        try {
            const owner = prepared.ownerAddress;
            let signature = pendingSignatureRef.current;
            let exact = await reconcile(prepared.transaction.safeTxHash);
            const ownerAccepted =
                serviceAcceptedHashRef.current?.toLowerCase() ===
                    prepared.transaction.safeTxHash.toLowerCase() ||
                (exact != null &&
                    hasOwnerSignature(exact, owner, signature?.data));
            if (serviceWriteUncertainRef.current && !ownerAccepted) {
                throw new Error(
                    t(`${translationKey}.serviceAcceptanceUnknown`),
                );
            }
            const report =
                exact == null
                    ? prepared
                    : { ...prepared, transaction: exact, isNew: false };
            let context = await buildFreshContext(report);
            const ownerSigned = context.confirmations.some((item) =>
                addressUtils.isAddressEqual(item.owner, owner),
            );
            const livePlan = getSafePlan({
                transaction: context.transaction,
                owner,
                signatureCount: context.confirmations.length,
                ownerSigned,
                landsOnCurrentNonce: context.landsOnCurrentNonce,
                bundleExecution: prepared.bundleExecution,
            });
            const plannedSign = plan?.includes('SIGN_SUBMIT') ?? false;
            const plannedExecute = plan?.includes('EXECUTE') ?? false;
            if (livePlan.includes('SIGN_SUBMIT') && !plannedSign) {
                analytics.fail('safe_transaction_sign', {
                    step: signStep,
                    status: 'plan_changed',
                });
                setPlanDiverged(true);
                fail(
                    'SIGN_SUBMIT',
                    new Error(t(`${dialogTranslationKey}.planChanged`)),
                    t(`${dialogTranslationKey}.planChanged`),
                );
                return;
            }
            if (!livePlan.includes('SIGN_SUBMIT')) {
                // Past the check above, an open attempt's signature is on the service.
                if (continuesUncertain) {
                    analytics.succeed('safe_transaction_sign');
                } else {
                    analytics.fail('safe_transaction_sign', {
                        step: signStep,
                        status: getSignNotNeededStatus({
                            ownerSigned,
                            signatureCount: context.confirmations.length,
                            confirmationsRequired:
                                context.transaction.confirmationsRequired,
                        }),
                    });
                }
                setSignatureNotNeeded(plannedSign);
                serviceAcceptedHashRef.current =
                    exact?.safeTxHash ?? context.safeTxHash;
                serviceWriteUncertainRef.current = false;
                setPrepared({
                    ...report,
                    transaction: context.transaction,
                    isNew: false,
                });
                refreshAfterAccepted();
                if (livePlan.includes('EXECUTE') && plannedExecute) {
                    setFlowStep('EXECUTE');
                } else {
                    track('transaction_end', 'service_accepted');
                    setIsComplete(true);
                }
                return;
            }
            if (!ownerAccepted) {
                if (signature == null) {
                    assertWallet(owner, prepared.walletRevision);
                    setSignSubmitPhase('signing');
                    signStep = 'sign';
                    signature = await context.protocolKit.signTypedData(
                        context.safeTransaction,
                    );
                    pendingSignatureRef.current = signature;
                    setSignSubmitPhase('submitting');
                    signStep = 'check';
                    context = await buildFreshContext(report);
                }
                assertWallet(owner, prepared.walletRevision);
                setSignSubmitPhase('submitting');
                signStep = 'submit';
                hasSubmitted = true;
                try {
                    if (context.isNew) {
                        await proposeTransaction({
                            urlParams: { network, address: externalAddress },
                            body: {
                                safeTransactionData:
                                    context.safeTransaction.data,
                                safeTxHash: context.safeTxHash,
                                senderAddress: owner,
                                senderSignature: signature.data,
                                origin: 'Aragon',
                            },
                        });
                    } else {
                        await confirmTransaction({
                            urlParams: {
                                network,
                                safeTxHash: context.safeTxHash,
                            },
                            body: { signature: signature.data },
                        });
                    }
                } catch (writeError) {
                    serviceWriteUncertainRef.current =
                        !SafeServiceError.isDefinitiveWriteError(writeError);
                    if (SafeServiceError.isRateLimitedError(writeError)) {
                        throw writeError;
                    }
                    exact = await reconcile(context.safeTxHash);
                    if (
                        exact == null ||
                        !hasOwnerSignature(exact, owner, signature.data)
                    ) {
                        throw writeError;
                    }
                }
            }
            // Acknowledgement is recorded before cache refresh or another wallet action.
            serviceAcceptedHashRef.current = context.safeTxHash;
            serviceWriteUncertainRef.current = false;
            if (hasSubmitted) {
                analytics.succeed('safe_transaction_sign');
                void safeTransactionOperationUtils.sync({
                    network,
                    safeAddress: externalAddress,
                    safeTxHash: context.safeTxHash,
                });
            } else {
                // Accepted by this dialog before without a signature of the owner, so none was made.
                analytics.fail('safe_transaction_sign', {
                    step: signStep,
                    status: 'not_signed',
                });
            }
            setPrepared({
                ...report,
                transaction: context.transaction,
                isNew: false,
            });
            refreshAfterAccepted();
            if (signature != null) {
                addConfirmation(context.confirmations, signature);
            }
            const nextPlan = getSafePlan({
                transaction: context.transaction,
                owner,
                signatureCount: context.confirmations.length,
                ownerSigned: context.confirmations.some((item) =>
                    addressUtils.isAddressEqual(item.owner, owner),
                ),
                landsOnCurrentNonce: context.landsOnCurrentNonce,
                bundleExecution: prepared.bundleExecution,
            });
            if (nextPlan.includes('EXECUTE') && !plannedExecute) {
                setPlanDiverged(true);
                fail(
                    'SIGN_SUBMIT',
                    new Error(t(`${dialogTranslationKey}.planChanged`)),
                    t(`${dialogTranslationKey}.planChanged`),
                );
                return;
            }
            if (nextPlan.includes('EXECUTE') && plannedExecute) {
                setFlowStep('EXECUTE');
            } else {
                track('transaction_end', 'service_accepted');
                setIsComplete(true);
            }
        } catch (signError) {
            const isRejected = isWalletRejection(signError);
            // A signature the service may have stored keeps its attempt open.
            if (!serviceWriteUncertainRef.current) {
                analytics.failOnError(
                    'safe_transaction_sign',
                    signError,
                    isRejected,
                    { step: signStep },
                );
            }
            fail(
                'SIGN_SUBMIT',
                signError,
                isRejected ? t(`${translationKey}.walletRejected`) : undefined,
            );
        } finally {
            refreshAfterAccepted();
            setWorkingStep(undefined);
        }
    }, [
        analytics,
        assertWallet,
        buildFreshContext,
        clearError,
        confirmTransaction,
        externalAddress,
        fail,
        getTransactionPrivateProps,
        plan,
        prepared,
        proposeTransaction,
        reconcile,
        refreshAfterAccepted,
        recoveryPending,
        reviewGateBlocked,
        t,
        track,
        network,
    ]);

    const verifyEffect = useCallback(
        (receipt: {
            logs: readonly { address: string; topics: readonly string[] }[];
        }) =>
            receipt.logs.some(
                (log) =>
                    addressUtils.isAddressEqual(
                        log.address,
                        proposal.pluginAddress,
                    ) &&
                    log.topics[0] === proposalResultReportedTopic &&
                    log.topics[1] ===
                        pad(numberToHex(BigInt(proposal.proposalIndex))) &&
                    log.topics[2] === pad(numberToHex(stage.stageIndex)),
            ),
        [proposal.pluginAddress, proposal.proposalIndex, stage.stageIndex],
    );
    const handleIndexed = useCallback(() => {
        if (indexedHandoffRef.current) {
            return;
        }

        indexedHandoffRef.current = true;
        setIndexingComplete(true);
        track('transaction_end', 'indexed');

        void Promise.allSettled([
            queryClient.invalidateQueries({
                queryKey: [GovernanceServiceKey.PROPOSAL_BY_SLUG],
            }),
            queryClient.invalidateQueries({
                queryKey: [GovernanceServiceKey.PROPOSAL_LIST],
            }),
        ]).then(() => {
            const hash = executedHashRef.current;
            const pending = pendingTransactionManager.get(intentId);
            const hashMatches =
                hash == null ||
                pending?.hash == null ||
                String(pending.hash).toLowerCase() === hash.toLowerCase();

            if (hashMatches) {
                pendingTransactionManager.clear(intentId);
            }

            if (hash != null) {
                try {
                    onExecuted?.(hash);
                } catch {
                    // Callback failures must not strand the indexed recovery record.
                }
            }
        });
    }, [intentId, onExecuted, queryClient, track]);
    const finishExecution = useCallback(
        (result: ISafeExecutionOutcomeReport) => {
            analytics.settleExecution(result);
            if (result.result === SafeExecutionResult.EXECUTED) {
                indexedHandoffRef.current = false;
                executedHashRef.current = result.hash;
                submittedHashRef.current = undefined;
                setExecutedHash(result.hash);
                setIndexingComplete(false);
                setRecoveryPending(false);
                setSubmittedHash(undefined);
                setExecutionSucceeded(true);
                setIsComplete(true);
                track('transaction_stage', 'executed');
                return;
            }
            if (result.result === SafeExecutionResult.EFFECT_MISSING) {
                pendingTransactionManager.clear(intentId);
                setRecoveryPending(false);
                setSubmittedHash(undefined);
                setTerminalFailure(true);
                // Cleared after `fail`, which reports the hash.
                fail(
                    'EXECUTE',
                    t(`${translationKey}.executionRecordedNothing`),
                );
                submittedHashRef.current = undefined;
                return;
            }
            if (result.result === SafeExecutionResult.FAILED) {
                if (result.outcome === SafeExecutionOutcome.UNMATCHED) {
                    setRecoveryPending(true);
                    setSubmittedHash(result.hash);
                    submittedHashRef.current = result.hash;
                    fail('EXECUTE', t(`${translationKey}.executionPending`));
                    return;
                }
                pendingTransactionManager.clear(intentId);
                setRecoveryPending(false);
                setSubmittedHash(undefined);
                if (result.outcome === SafeExecutionOutcome.EXECUTION_FAILURE) {
                    setTerminalFailure(true);
                }
                if (recoveryState.status === 'valid') {
                    setWalletChanged(true);
                }
                // Cleared after `fail`, which reports the hash.
                fail(
                    'EXECUTE',
                    t(
                        `${translationKey}.${result.outcome === SafeExecutionOutcome.EXECUTION_FAILURE ? 'executionInnerFailed' : 'executionReverted'}`,
                    ),
                );
                submittedHashRef.current = undefined;
                return;
            }
            pendingTransactionManager.clear(intentId);
            submittedHashRef.current = undefined;
            setRecoveryPending(false);
            setSubmittedHash(undefined);
            fail(
                'EXECUTE',
                t(`${translationKey}.${executionRefusalKeys[result.result]}`),
            );
        },
        [analytics, fail, intentId, recoveryState.status, t, track],
    );
    const handleExecute = useCallback(async () => {
        if (prepared == null || (!recoveryPending && reviewGateBlocked)) {
            return;
        }
        setActionStarted(true);
        clearError();
        track('transaction_stage', 'execute');
        setWorkingStep('EXECUTE');
        const executePrivateProps = getTransactionPrivateProps(
            prepared.transaction.safeTxHash,
        );
        let hasExecuteAttempt = false;
        let recovery: ISafeRecoveryContext | undefined;
        try {
            const stored = pendingTransactionManager.get(intentId);
            if (stored?.recovery != null) {
                // An execution sent before the dialog opened is settled without a start of its own.
                analytics.resume(
                    'safe_transaction_execute',
                    { network },
                    executePrivateProps,
                );
                hasExecuteAttempt = true;
                const context = parseSafeRecoveryContext(stored.recovery);
                if (
                    context == null ||
                    context.chainId !== stored.chainId ||
                    context.safeAddress.toLowerCase() !==
                        externalAddress.toLowerCase() ||
                    context.chainId !== requiredChainId ||
                    context.proposal.proposalId !== proposal.id ||
                    !addressUtils.isAddressEqual(
                        context.proposal.pluginAddress,
                        proposal.pluginAddress,
                    ) ||
                    context.proposal.stageIndex !== stage.stageIndex
                ) {
                    throw new Error(
                        t(`${translationKey}.recoveryContextMismatch`),
                    );
                }
                recovery = context;
                setRecoveryPending(true);
                let hash = stored.hash;
                if (hash == null) {
                    const exact = await reconcile(context.safeTxHash);
                    if (
                        exact == null ||
                        !exact.isExecuted ||
                        !isHex(exact.transactionHash) ||
                        exact.transactionHash.length !== 66
                    ) {
                        throw new Error(
                            t(`${translationKey}.executionSubmissionUnknown`),
                        );
                    }
                    const envelope =
                        safeTransactionEnvelopeUtils.getEnvelope(exact);
                    const matchesReview = Object.entries(
                        context.reviewedTx,
                    ).every(
                        ([key, value]) =>
                            String(
                                envelope[key as keyof typeof envelope],
                            ).toLowerCase() === String(value).toLowerCase(),
                    );
                    if (!matchesReview) {
                        throw new Error(
                            t(`${translationKey}.recoveryContextMismatch`),
                        );
                    }
                    hash = exact.transactionHash;
                    pendingTransactionManager.registerSubmitted(
                        intentId,
                        {
                            hash,
                            chainId: context.chainId,
                            submittedAt: stored.submittedAt,
                        },
                        {
                            type: intentType,
                            scope: intentScope,
                            recovery: { ...context },
                        },
                    );
                }
                submittedHashRef.current = hash;
                setSubmittedHash(hash);
                setExecutionPhase('verifying');
                const result = await safeTransactionOperationUtils.resume({
                    hash,
                    safeTxHash: context.safeTxHash,
                    safeAddress: context.safeAddress,
                    network,
                    verifyEffect,
                });
                finishExecution(result);
                return;
            }
            if (terminalFailure) {
                throw new Error(t(`${translationKey}.executionTerminal`));
            }
            submittedHashRef.current = undefined;
            setSubmittedHash(undefined);
            setRecoveryPending(false);
            const context = await buildFreshContext(prepared);
            if (!context.landsOnCurrentNonce) {
                throw new Error(t(`${translationKey}.nonceNotCurrent`));
            }
            const executorApproval =
                context.confirmations.length <
                    context.transaction.confirmationsRequired &&
                !context.confirmations.some((confirmation) =>
                    addressUtils.isAddressEqual(
                        confirmation.owner,
                        prepared.ownerAddress,
                    ),
                );
            // The owner's approval carried by the execution is reported here: it never reaches the service.
            analytics.start(
                'safe_transaction_execute',
                { network, ...(executorApproval && { executorApproval }) },
                executePrivateProps,
            );
            hasExecuteAttempt = true;
            const executionRecovery = {
                safeAddress: externalAddress as Hex,
                chainId: requiredChainId,
                safeTxHash: context.safeTxHash,
                reviewedTx: safeTransactionEnvelopeUtils.getEnvelope(
                    context.transaction,
                ),
                proposal: {
                    proposalId: proposal.id,
                    pluginAddress: proposal.pluginAddress as Hex,
                    stageIndex: stage.stageIndex,
                },
            } satisfies ISafeRecoveryContext;
            recovery = executionRecovery;
            setExecutionPhase('wallet');
            const result = await safeTransactionOperationUtils.execute({
                protocolKit: context.protocolKit,
                safeTransaction: context.safeTransaction,
                safeTxHash: context.safeTxHash,
                safeAddress: externalAddress,
                network,
                confirmations: context.confirmations,
                sender: prepared.ownerAddress,
                verifyEffect,
                assertWallet: () =>
                    assertWallet(
                        prepared.ownerAddress,
                        prepared.walletRevision,
                    ),
                onSubmitted: (hash) => {
                    submittedHashRef.current = hash;
                    setSubmittedHash(hash);
                    setExecutionPhase('confirming');
                    setRecoveryPending(true);
                    pendingTransactionManager.registerSubmitted(
                        intentId,
                        { hash, chainId: requiredChainId },
                        {
                            type: intentType,
                            scope: intentScope,
                            recovery: executionRecovery,
                        },
                    );
                },
            });
            setExecutionPhase('verifying');
            finishExecution(result);
        } catch (executionError) {
            const hash =
                executionError instanceof SafeExecutionPendingError
                    ? executionError.hash
                    : submittedHashRef.current;
            if (hash != null) {
                setExecutionPhase('confirming');
            }
            if (recovery != null) {
                if (
                    hash != null &&
                    pendingTransactionManager.get(intentId)?.hash !== hash
                ) {
                    pendingTransactionManager.registerSubmitted(
                        intentId,
                        { hash, chainId: requiredChainId },
                        {
                            type: intentType,
                            scope: intentScope,
                            recovery: { ...recovery },
                        },
                    );
                } else if (
                    executionError instanceof SafeExecutionSubmissionError
                ) {
                    pendingTransactionManager.registerSubmissionUncertain(
                        intentId,
                        { chainId: requiredChainId },
                        {
                            type: intentType,
                            scope: intentScope,
                            recovery: { ...recovery },
                        },
                    );
                }
            }
            // A pending execution keeps its attempt open.
            if (pendingTransactionManager.get(intentId)?.recovery != null) {
                setRecoveryPending(true);
                fail(
                    'EXECUTE',
                    executionError,
                    t(
                        `${translationKey}.${hash == null ? 'executionSubmissionUnknown' : 'executionPending'}`,
                    ),
                );
            } else {
                // A check failed before the execution was set up.
                if (!hasExecuteAttempt) {
                    analytics.start(
                        'safe_transaction_execute',
                        { network },
                        executePrivateProps,
                    );
                }
                const isRejected = isWalletRejection(executionError);
                analytics.failOnError(
                    'safe_transaction_execute',
                    executionError,
                    isRejected,
                );
                fail(
                    'EXECUTE',
                    executionError,
                    isRejected
                        ? t(`${translationKey}.executionWalletRejected`)
                        : undefined,
                );
            }
        } finally {
            refreshAfterAccepted();
            setWorkingStep(undefined);
        }
    }, [
        analytics,
        assertWallet,
        buildFreshContext,
        clearError,
        externalAddress,
        fail,
        finishExecution,
        getTransactionPrivateProps,
        intentId,
        intentScope,
        network,
        prepared,
        proposal.id,
        proposal.pluginAddress,
        reconcile,
        recoveryPending,
        refreshAfterAccepted,
        requiredChainId,
        reviewGateBlocked,
        stage.stageIndex,
        t,
        terminalFailure,
        track,
        verifyEffect,
    ]);

    const restartReview = useCallback(async () => {
        let transaction = prepared?.isNew ? undefined : prepared?.transaction;
        if (serviceWriteUncertainRef.current && prepared != null) {
            setWorkingStep('SIGN_SUBMIT');
            clearError();
            try {
                const exact = await reconcile(prepared.transaction.safeTxHash);
                if (
                    exact == null ||
                    !hasOwnerSignature(
                        exact,
                        prepared.ownerAddress,
                        pendingSignatureRef.current?.data,
                    )
                ) {
                    throw new Error(
                        t(`${translationKey}.serviceAcceptanceUnknown`),
                    );
                }
                transaction = exact;
                analytics.succeed('safe_transaction_sign');
            } catch (reconciliationError) {
                fail('SIGN_SUBMIT', reconciliationError);
                return;
            } finally {
                setWorkingStep(undefined);
            }
        }
        reviewSeedRef.current = transaction;
        pendingSignatureRef.current = undefined;
        serviceAcceptedHashRef.current = undefined;
        serviceWriteUncertainRef.current = false;
        setPrepared(undefined);
        setPlan(undefined);
        setPrepareError(undefined);
        setIsPreparing(true);
        setReviewGateBlocked(true);
        setSignatureNotNeeded(false);
        setActionStarted(false);
        setPlanDiverged(false);
        setIsComplete(false);
        setExecutionSucceeded(false);
        executedHashRef.current = undefined;
        indexedHandoffRef.current = false;
        setExecutedHash(undefined);
        setIndexingComplete(false);
        setTerminalFailure(false);
        setWalletChanged(false);
        setFlowStep(undefined);
        clearError();
        preparationStartedRef.current = true;
        runPreparation();
    }, [analytics, clearError, fail, prepared, reconcile, runPreparation, t]);

    const { activeStep, updateActiveStep } = stepper;
    const requiresReview =
        (walletChanged || planDiverged) &&
        prepared != null &&
        !recoveryPending &&
        !isComplete;
    const numberedSteps = plan ?? [];

    useEffect(() => {
        if (isComplete) {
            return;
        }

        const timeout = setTimeout(() => {
            if (flowStep != null && numberedSteps.includes(flowStep)) {
                updateActiveStep(flowStep);
            }
        }, 0);
        return () => clearTimeout(timeout);
    }, [flowStep, isComplete, numberedSteps, updateActiveStep]);

    const executionUnavailable =
        isComplete &&
        plan?.includes('EXECUTE') === true &&
        !executionSucceeded &&
        !recoveryPending;
    const customSteps = useMemo<ITransactionDialogStep<SafeStep>[]>(() => {
        const getState = (
            step: NumberedSafeStep,
        ): ITransactionStatusStepMeta['state'] => {
            if (requiresReview && step === activeStep) {
                return 'error';
            }
            if (errorStep === step) {
                return 'error';
            }
            if (workingStep === step) {
                return 'pending';
            }
            if (step === 'SIGN_SUBMIT') {
                if (signatureNotNeeded) {
                    return 'warning';
                }
                return flowStep === 'EXECUTE' || isComplete
                    ? 'success'
                    : 'idle';
            }
            if (executionUnavailable) {
                return 'warning';
            }
            if (executionSucceeded) {
                return 'success';
            }
            return terminalFailure ? 'error' : 'idle';
        };
        const actionFor = (step: NumberedSafeStep) => {
            if (requiresReview) {
                return restartReview;
            }
            if (step === 'SIGN_SUBMIT') {
                return () => {
                    clearError();
                    withNetworkSwitch(() => void handleSignSubmit());
                };
            }
            return () => {
                clearError();
                const runExecute = () => void handleExecute();
                if (pendingTransactionManager.get(intentId)?.recovery == null) {
                    withNetworkSwitch(runExecute);
                } else {
                    runExecute();
                }
            };
        };
        const failedStep = requiresReview ? activeStep : errorStep;
        const failedLabel =
            errorLabel ??
            (requiresReview ? t(`${translationKey}.walletChanged`) : undefined);
        const walletAddon = {
            label: t('app.shared.transactionDialog.step.APPROVE.addon'),
            icon: IconType.BLOCKCHAIN_WALLET,
        };
        return numberedSteps.map((step, order) => ({
            id: step,
            order,
            meta: {
                label: t(
                    `app.safe.safeProposalTransactionDialog.steps.${
                        step === 'SIGN_SUBMIT' && workingStep === step
                            ? signSubmitPhase
                            : step === 'EXECUTE' && workingStep === step
                              ? executionPhase === 'wallet'
                                  ? 'wallet_approval'
                                  : executionPhase === 'confirming'
                                    ? 'chain_confirmation'
                                    : 'result_verification'
                              : step.toLowerCase()
                    }`,
                ),
                state: getState(step),
                errorLabel: failedStep === step ? failedLabel : undefined,
                warningLabel:
                    step === 'SIGN_SUBMIT' && signatureNotNeeded
                        ? t(`${dialogTranslationKey}.signatureNotNeeded`)
                        : step === 'EXECUTE' && executionUnavailable
                          ? t(`${dialogTranslationKey}.executionUnavailable`)
                          : undefined,
                action: actionFor(step),
                addon:
                    workingStep === step &&
                    ((step === 'SIGN_SUBMIT' &&
                        signSubmitPhase === 'signing') ||
                        (step === 'EXECUTE' &&
                            executionPhase === 'wallet' &&
                            submittedHash == null))
                        ? walletAddon
                        : undefined,
            },
        }));
    }, [
        activeStep,
        clearError,
        errorLabel,
        errorStep,
        executionSucceeded,
        executionUnavailable,
        flowStep,
        handleExecute,
        handleSignSubmit,
        intentId,
        isComplete,
        numberedSteps,
        requiresReview,
        restartReview,
        signatureNotNeeded,
        signSubmitPhase,
        submittedHash,
        t,
        terminalFailure,
        withNetworkSwitch,
        executionPhase,
        workingStep,
    ]);

    const primaryStepLabel = requiresReview
        ? t(`${dialogTranslationKey}.actions.review`)
        : recoveryPending
          ? t(`${dialogTranslationKey}.actions.resume`)
          : flowStep === 'SIGN_SUBMIT'
            ? t(`${dialogTranslationKey}.actions.sign_submit`)
            : t(`${dialogTranslationKey}.actions.execute`);
    const gateBlocksAction =
        !requiresReview &&
        !recoveryPending &&
        reviewGateBlocked &&
        flowStep != null;
    const primaryDisabled =
        !isComplete &&
        (activeStep !== flowStep ||
            workingStep != null ||
            (walletPending && !recoveryPending) ||
            retryAt != null ||
            gateBlocksAction ||
            terminalFailure);
    const currentStepIndex =
        activeStep === TransactionDialogStep.INDEXING
            ? numberedSteps.length
            : flowStep == null
              ? -1
              : numberedSteps.indexOf(flowStep);

    const retryPreparation = useCallback(() => {
        preparationStartedRef.current = true;
        setPrepared(undefined);
        setPlan(undefined);
        setPrepareError(undefined);
        setIsPreparing(true);
        runPreparation();
    }, [runPreparation]);

    // Recheck on Done: the immediate post-sign read may precede service indexing.
    const handleClose = useCallback(() => {
        if (isComplete) {
            refreshAfterAccepted();
        }
        close(location.id);
    }, [close, isComplete, location.id, refreshAfterAccepted]);

    if (plan == null || prepared == null) {
        return (
            <>
                <Dialog.Header
                    description={t(
                        'app.safe.safeProposalTransactionDialog.description',
                    )}
                    title={t('app.safe.safeProposalTransactionDialog.title')}
                />
                <Dialog.Content>
                    <div className="flex flex-col gap-group pb-group--12-16">
                        {isPreparing ? (
                            <>
                                <StateSkeletonBar size="lg" width="60%" />
                                <StateSkeletonBar size="lg" width="90%" />
                                <StateSkeletonBar size="lg" width="75%" />
                            </>
                        ) : (
                            <AlertCard
                                message={t(
                                    `${dialogTranslationKey}.loadingError`,
                                )}
                                variant="critical"
                            >
                                {prepareError}
                            </AlertCard>
                        )}
                    </div>
                </Dialog.Content>
                <Dialog.Footer
                    primaryAction={{
                        label: isPreparing
                            ? t(`${dialogTranslationKey}.actions.loading`)
                            : t('app.shared.transactionDialog.footer.retry'),
                        onClick: isPreparing ? undefined : retryPreparation,
                        disabled: isPreparing,
                        isLoading: isPreparing,
                    }}
                    secondaryAction={{
                        label: t('app.shared.transactionDialog.footer.cancel'),
                        onClick: () => close(location.id),
                    }}
                />
            </>
        );
    }

    return (
        <TransactionDialog
            completion={{
                label: t('app.safe.safeProposalTransactionDialog.completion'),
                onClick: handleClose,
            }}
            customSteps={customSteps}
            description={t(
                'app.safe.safeProposalTransactionDialog.description',
            )}
            disableCancel={workingStep != null && !recoveryPending}
            indexingFallbackUrl={proposalUrl}
            isComplete={isComplete}
            mode="custom"
            network={network}
            onDismiss={handleClose}
            onIndexed={handleIndexed}
            primaryActionDisabled={primaryDisabled}
            showStatus={actionStarted || isComplete}
            stepper={stepper}
            submitLabel={primaryStepLabel}
            title={t('app.safe.safeProposalTransactionDialog.title')}
            transactionHash={executedHash}
            transactionInfo={{
                title: t(
                    'app.safe.safeProposalTransactionDialog.transactionInfo',
                ),
                current: currentStepIndex < 0 ? 1 : currentStepIndex + 1,
                total: numberedSteps.length + (executionSucceeded ? 1 : 0),
            }}
            transactionType={
                executionSucceeded
                    ? TransactionType.PROPOSAL_REPORT_RESULTS
                    : undefined
            }
        >
            <div className="flex flex-col gap-related">
                <SafeTransactionReviewContent
                    costNote={reviewCostNote}
                    intent={reviewIntent}
                    network={network}
                    onGateChange={setReviewGateBlocked}
                    safeAddress={externalAddress}
                    safeVersion={prepared.safeVersion}
                    transaction={prepared.transaction}
                />
                {isComplete && (!executionSucceeded || indexingComplete) && (
                    <div className="type-supporting--compact-detail text-surface-primary-detail">
                        {t(
                            `${dialogTranslationKey}.${
                                executionSucceeded
                                    ? 'executionVerified'
                                    : 'confirmationRecorded'
                            }`,
                        )}
                    </div>
                )}
                {executionUnavailable && (
                    <AlertCard
                        message={t(
                            `${dialogTranslationKey}.executionUnavailable`,
                        )}
                        variant="warning"
                    />
                )}
                {recoveryPending && (
                    <AlertCard
                        message={t(
                            `${dialogTranslationKey}.${
                                submittedHash == null
                                    ? 'submissionUnknown'
                                    : 'recoveryPending'
                            }`,
                        )}
                        variant="warning"
                    />
                )}
            </div>
        </TransactionDialog>
    );
};
