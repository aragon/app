'use client';

import { ChainEntityType, IconType, invariant } from '@aragon/gov-ui-kit';
import {
    skipToken,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { Hex } from 'viem';
import { ApplicationDialogId } from '@/modules/application/constants/applicationDialogId';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import {
    SafeServiceKey,
    useSafePendingTransaction,
} from '@/shared/api/safeService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import {
    type ITransactionDialogActionParams,
    type ITransactionDialogStep,
    type ITransactionDialogStepMeta,
    TransactionDialog,
    TransactionDialogStep,
} from '@/shared/components/transactionDialog';
import type { TransactionStatusState } from '@/shared/components/transactionStatus';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { useNetworkSwitch } from '@/shared/hooks/useNetworkSwitch';
import { usePendingTransaction } from '@/shared/hooks/usePendingTransaction';
import { useStepper } from '@/shared/hooks/useStepper';
import {
    buildIntentId,
    pendingTransactionManager,
} from '@/shared/utils/pendingTransactionManager';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { SafeTransactionPreview } from '../../components/safeTransactionPreview';
import { safeQueueReadLimit } from '../../constants/safeQueries';
import { useSafeOperationErrorLabel } from '../../hooks/useSafeOperationErrorLabel';
import { useSafeTransactionAnalytics } from '../../hooks/useSafeTransactionAnalytics';
import { useSafeTransactionWarnings } from '../../hooks/useSafeTransactionWarnings';
import { SafeExecutionOutcome } from '../../utils/safeExecutionOutcomeUtils';
import {
    SafeProtocolKitError,
    safeProtocolKitUtils,
} from '../../utils/safeProtocolKitUtils';
import {
    type ISafeExecutionRefusal,
    type ISafeSettledExecution,
    isNotExecutableError,
    isUserRejectionError,
    SafeExecutionPendingError,
    SafeExecutionResult,
    SafeExecutionSubmissionError,
    SafeOperationError,
    type SafeOperationErrorReason,
    safeTransactionOperationUtils,
} from '../../utils/safeTransactionOperationUtils';
import { safeTransactionUtils } from '../../utils/safeTransactionUtils';
import type { ISafeExecuteTransactionDialogProps } from './safeExecuteTransactionDialog.api';

const translationKey = 'app.safe.safeExecuteTransactionDialog';
const sharedKey = 'app.shared.transactionDialog';

const analyticsFlow = 'safe_transaction_execute';

/**
 * Error shown for an execution that was not sent. `REJECTED` covers a call that would revert, but also a network error,
 * so its text only says that the simulation failed.
 */
const executionRefusalReasons: Record<
    ISafeExecutionRefusal['result'],
    SafeOperationErrorReason
> = {
    [SafeExecutionResult.AUTHORITY_CHANGED]: 'notExecutable',
    [SafeExecutionResult.NONCE_CHANGED]: 'notExecutable',
    [SafeExecutionResult.CONTRACT_WALLET_UNSUPPORTED]:
        'contractWalletUnsupported',
    [SafeExecutionResult.REJECTED]: 'simulationFailed',
};

/**
 * Time after which an execution may be stuck, the same as for every other transaction.
 */
const slowConfirmationTimeout = 90_000;

/**
 * Pause before a receipt that could not be read is awaited again.
 */
const receiptRetryDelay = 10_000;

const signActionLabelKeys: Partial<Record<TransactionStatusState, string>> = {
    idle: `${sharedKey}.footer.approve.idle`,
    pending: `${sharedKey}.footer.approve.pending`,
    warning: `${sharedKey}.footer.approve.error`,
    error: `${sharedKey}.footer.approve.error`,
};

/**
 * Executes a queued Safe transaction that has its approvals, in three steps: prepare, sign and confirm. Any wallet can
 * do it, not only an owner. An execution already sent is followed instead of sent again.
 */
export const SafeExecuteTransactionDialog: React.FC<
    ISafeExecuteTransactionDialogProps
> = (props) => {
    const { location } = props;

    invariant(
        location.params != null,
        'SafeExecuteTransactionDialog: required parameters must be set.',
    );

    const { network, safeAddress, safeTxHash, onSafeStateChange } =
        location.params;

    const { address: sender } = useWalletAccount();
    invariant(
        sender != null,
        'SafeExecuteTransactionDialog: a wallet must be connected.',
    );

    const { t } = useTranslations();
    const { open, close } = useDialogContext();
    const queryClient = useQueryClient();
    const analytics = useSafeTransactionAnalytics();
    const getErrorLabel = useSafeOperationErrorLabel();
    const { buildEntityUrl } = useDaoChain({ network });
    const { requiredChainId: chainId, withNetworkSwitch } = useNetworkSwitch({
        network,
    });

    const reference = { network, safeAddress, safeTxHash };
    const analyticsParams = [
        analyticsFlow,
        { network },
        plausibleAnalyticsUtils.getPrivateProps({
            network,
            address: safeAddress,
            safeTxHash,
        }),
    ] as const;

    const intentId = buildIntentId({
        type: 'safe-transaction-execution',
        ...reference,
    });
    const pendingExecution = usePendingTransaction(intentId);
    const { hash: pendingHash, submittedAt } = pendingExecution ?? {};
    // The answer of the wallet was lost, so an execution may be on its way without a hash to follow.
    const isUncertain = pendingExecution != null && pendingHash == null;

    const walletRequestId = buildIntentId({
        type: 'safe-transaction-execution-request',
        ...reference,
    });
    // The wallet is open, maybe since before the dialog was closed and opened again.
    const isAwaitingWallet = usePendingTransaction(walletRequestId) != null;

    const [initialHash] = useState(isAwaitingWallet ? undefined : pendingHash);
    const stepper = useStepper<
        ITransactionDialogStepMeta,
        TransactionDialogStep
    >({
        initialActiveStep:
            initialHash == null
                ? TransactionDialogStep.PREPARE
                : TransactionDialogStep.CONFIRM,
    });
    const { activeStep, updateActiveStep } = stepper;

    // The transaction as the page already shows it, until it is read again. It is only displayed.
    const { data: queuedTransaction } = useSafePendingTransaction({
        urlParams: { network, address: safeAddress, safeTxHash },
        queryParams: { limit: safeQueueReadLimit },
    });
    const [transaction, setTransaction] = useState(
        queuedTransaction ?? undefined,
    );

    // The execution that used the nonce. Kept until the page is reloaded, as a dialog that was closed can be the one to
    // see it, and the answer to another request can still arrive after it.
    const executedHashKey = ['safeExecutedHash', reference];
    const { data: executedHash } = useQuery<Hex>({
        queryKey: executedHashKey,
        queryFn: skipToken,
        gcTime: Number.POSITIVE_INFINITY,
    });
    const isExecuted = executedHash != null;
    const hasExecuted = () => queryClient.getQueryData(executedHashKey) != null;

    const [isSlow, setIsSlow] = useState(false);

    const refresh = () => {
        for (const key of [
            SafeServiceKey.SAFE_INFO,
            SafeServiceKey.SAFE_PENDING_TRANSACTIONS,
            SafeServiceKey.SAFE_TRANSACTION_HISTORY,
        ]) {
            void queryClient.invalidateQueries({ queryKey: [key] });
        }
        onSafeStateChange?.();
    };

    const refreshIfNotExecutable = (error: unknown) => {
        if (isNotExecutableError(error)) {
            // An execution with a hash is still followed, which settles it.
            if (isUncertain) {
                pendingTransactionManager.clear(intentId);
            }
            refresh();
        }
    };

    const registerSubmitted = (hash: Hex) => {
        if (!hasExecuted()) {
            pendingTransactionManager.registerSubmitted(intentId, {
                hash,
                chainId,
            });
        }
    };

    const prepareMutation = useMutation({
        mutationFn: async () =>
            safeTransactionOperationUtils.prepareExecution({
                ...reference,
                protocolKit: await safeProtocolKitUtils.initReadOnly({
                    chainId,
                    safeAddress,
                }),
            }),
        onSuccess: (value) => {
            setTransaction(value.transaction);
            updateActiveStep(TransactionDialogStep.APPROVE);
        },
        onError: refreshIfNotExecutable,
    });

    const settle = (report: ISafeSettledExecution) => {
        const isNonceUsed =
            report.outcome === SafeExecutionOutcome.EXECUTION_SUCCESS ||
            report.outcome === SafeExecutionOutcome.EXECUTION_FAILURE;

        // An execution sent twice, or followed again by a reopened dialog, is settled once.
        const { hash: currentHash } =
            pendingTransactionManager.get(intentId) ?? {};
        if (hasExecuted() || (!isNonceUsed && currentHash !== report.hash)) {
            return;
        }

        if (isNonceUsed) {
            queryClient.setQueryData(executedHashKey, report.hash);
        }
        pendingTransactionManager.clear(intentId);
        // An execution sent before the dialog opened is settled without a start of its own.
        analytics.resume(...analyticsParams);
        analytics.settleExecution(report);

        if (isNonceUsed) {
            refresh();
        }
    };

    const followMutation = useMutation({
        mutationFn: (hash: Hex) => {
            let followedHash = hash;

            return safeTransactionOperationUtils.follow({
                ...reference,
                hash,
                onSubmitted: (nextHash) => {
                    // An execution sent after this one keeps its record.
                    const { hash: currentHash } =
                        pendingTransactionManager.get(intentId) ?? {};
                    if (currentHash === followedHash) {
                        registerSubmitted(nextHash);
                    }
                    followedHash = nextHash;
                },
            });
        },
        retry: (_count, error) => error instanceof SafeExecutionPendingError,
        retryDelay: receiptRetryDelay,
        onSuccess: settle,
    });

    const sendMutation = useMutation({
        mutationFn: async () => {
            analytics.start(...analyticsParams);

            try {
                await new Promise<void>((resolve, reject) =>
                    withNetworkSwitch(resolve, reject),
                );
                // Not earlier: the answer to a network switch never arrives once the dialog is closed.
                pendingTransactionManager.registerPending(walletRequestId);

                const protocolKit = await safeProtocolKitUtils.initForOwner({
                    owner: sender,
                    chainId,
                    safeAddress,
                });
                // The transaction can be executed elsewhere while the dialog is open, so it is prepared again.
                const { transaction: current, safeTransaction } =
                    await safeTransactionOperationUtils.prepareExecution({
                        ...reference,
                        protocolKit,
                    });
                const sent = await safeTransactionOperationUtils.send({
                    ...reference,
                    protocolKit,
                    safeTransaction,
                    confirmations: current.confirmations,
                    sender,
                    assertWallet: () => {
                        if (
                            safeProtocolKitUtils.getOwnerConnection(
                                sender,
                                chainId,
                            ) == null
                        ) {
                            throw new SafeProtocolKitError('walletRequired');
                        }
                    },
                });

                if ('result' in sent) {
                    analytics.settleExecution(sent);
                    throw new SafeOperationError(
                        executionRefusalReasons[sent.result],
                    );
                }

                return sent.hash;
            } catch (error: unknown) {
                if (error instanceof SafeExecutionSubmissionError) {
                    if (!hasExecuted()) {
                        pendingTransactionManager.registerSubmissionUncertain(
                            intentId,
                            { chainId },
                            { recovery: reference },
                        );
                    }
                    throw error;
                }

                analytics.failOnError(
                    analyticsFlow,
                    error,
                    isUserRejectionError(error),
                );
                throw error;
            }
        },
        // Followed from here and not by the next step, as the dialog can be closed while the wallet is open.
        onSuccess: (hash) => {
            registerSubmitted(hash);
            followMutation.mutate(hash);
            updateActiveStep(TransactionDialogStep.CONFIRM);
        },
        onError: refreshIfNotExecutable,
        onSettled: () => pendingTransactionManager.clear(walletRequestId),
    });

    const { mutate: follow } = followMutation;
    const isSentBeforeReopening =
        activeStep === TransactionDialogStep.APPROVE &&
        sendMutation.isIdle &&
        !isAwaitingWallet;

    // The wallet answered a request made before the dialog was closed and opened again.
    useEffect(() => {
        if (isSentBeforeReopening && pendingHash != null) {
            follow(pendingHash);
            updateActiveStep(TransactionDialogStep.CONFIRM);
        }
    }, [isSentBeforeReopening, pendingHash, follow, updateActiveStep]);

    const isConfirming =
        activeStep === TransactionDialogStep.CONFIRM &&
        followMutation.isPending;

    useEffect(() => {
        if (!isConfirming || submittedAt == null) {
            return;
        }

        const timeout = setTimeout(
            () => setIsSlow(true),
            Math.max(submittedAt + slowConfirmationTimeout - Date.now(), 0),
        );

        return () => {
            clearTimeout(timeout);
            setIsSlow(false);
        };
    }, [isConfirming, submittedAt]);

    // Safe to repeat: the approvals only fit the nonce of the transaction, so it cannot execute twice.
    const send = (params?: ITransactionDialogActionParams) => {
        updateActiveStep(TransactionDialogStep.APPROVE);
        sendMutation.mutate(undefined, { onError: params?.onError });
    };

    const confirmResend = (params?: ITransactionDialogActionParams) =>
        open(ApplicationDialogId.RETRY_TRANSACTION_WARNING, {
            params: { onRetry: () => send(params) },
            stack: true,
        });

    // An execution sent before may still be mined.
    const sendOrConfirm = pendingExecution == null ? send : confirmResend;

    const handleConfirmAction = (params?: ITransactionDialogActionParams) => {
        if (followMutation.isIdle && initialHash != null) {
            followMutation.mutate(initialHash);
            return;
        }

        sendOrConfirm(params);
    };

    // An execution sent before the dialog opened skips the steps before its confirmation.
    const prepareState =
        activeStep === TransactionDialogStep.PREPARE && !isExecuted
            ? prepareMutation.status
            : 'success';
    const failedCheckLabel = getErrorLabel(sendMutation.error);
    const sendState = isAwaitingWallet
        ? 'pending'
        : isUncertain && !sendMutation.isPending && failedCheckLabel == null
          ? 'warning'
          : sendMutation.status;
    const signState =
        isExecuted || activeStep === TransactionDialogStep.CONFIRM
            ? 'success'
            : sendState;
    // A failed check never reached the wallet, so the button says "Retry", the default of the footer.
    const signActionLabelKey =
        failedCheckLabel == null ? signActionLabelKeys[signState] : undefined;

    // A followed execution that did not use the nonce was reverted or cancelled.
    const followState = followMutation.isSuccess
        ? 'error'
        : isSlow
          ? 'warning'
          : followMutation.status;
    const confirmState = isExecuted
        ? 'success'
        : activeStep === TransactionDialogStep.CONFIRM
          ? followState
          : 'idle';

    const executionHash =
        executedHash ?? followMutation.data?.hash ?? pendingHash;

    const steps: ITransactionDialogStep<TransactionDialogStep>[] = [
        {
            id: TransactionDialogStep.PREPARE,
            order: 0,
            meta: {
                label: t(`${sharedKey}.step.PREPARE.label`),
                errorLabel:
                    getErrorLabel(prepareMutation.error) ??
                    t(`${sharedKey}.step.PREPARE.errorLabel`),
                state: prepareState,
                action: (params) =>
                    prepareMutation.mutate(undefined, {
                        onError: params?.onError,
                    }),
                auto: true,
            },
        },
        {
            id: TransactionDialogStep.APPROVE,
            order: 1,
            meta: {
                label: t(`${sharedKey}.step.APPROVE.label`),
                errorLabel:
                    failedCheckLabel ??
                    t(`${sharedKey}.step.APPROVE.errorLabel`),
                warningLabel: t(`${translationKey}.uncertain`),
                state: signState,
                action: sendOrConfirm,
                actionLabel:
                    signActionLabelKey == null
                        ? undefined
                        : t(signActionLabelKey),
                addon: {
                    label: t(`${sharedKey}.step.APPROVE.addon`),
                    icon: IconType.BLOCKCHAIN_WALLET,
                },
            },
        },
        {
            id: TransactionDialogStep.CONFIRM,
            order: 2,
            meta: {
                label: t(`${sharedKey}.step.CONFIRM.label`),
                errorLabel: t(`${sharedKey}.step.CONFIRM.errorLabel`),
                warningLabel: t(`${sharedKey}.step.CONFIRM.warningLabel`),
                state: confirmState,
                action: handleConfirmAction,
                actionLabel:
                    confirmState === 'warning'
                        ? t(`${sharedKey}.footer.confirm.warning`)
                        : undefined,
                auto: true,
                addon:
                    executionHash == null
                        ? undefined
                        : {
                              label: t(`${sharedKey}.step.CONFIRM.addon`),
                              href: buildEntityUrl({
                                  type: ChainEntityType.TRANSACTION,
                                  id: executionHash,
                              }),
                          },
            },
        },
    ];

    const handleClose = () => close(location.id);

    const warnings = useSafeTransactionWarnings({
        network,
        safeAddress,
        transaction: isExecuted ? undefined : transaction,
    });

    const isRejection =
        transaction != null &&
        safeTransactionUtils.isRejection({
            safeTxHash,
            nonce: transaction.nonce,
            safeAddress,
            chainId,
        });

    return (
        <TransactionDialog<TransactionDialogStep>
            completion={{
                label: t(`${translationKey}.done`),
                onClick: handleClose,
            }}
            customSteps={steps}
            description={t(`${translationKey}.description`)}
            disableCancel={isExecuted || (isConfirming && !isSlow)}
            hasWarning={warnings.length > 0}
            isComplete={isExecuted}
            mode="custom"
            network={network}
            onDismiss={handleClose}
            showConfirmWarning={confirmState === 'warning'}
            statusBeforeChildren={false}
            stepper={stepper}
            submitLabel={t(`${translationKey}.title`)}
            title={t(`${translationKey}.title`)}
        >
            <SafeTransactionPreview
                isDraft={false}
                isRejection={isRejection}
                network={network}
                safeAddress={safeAddress}
                transaction={transaction}
                warnings={warnings}
            />
        </TransactionDialog>
    );
};
