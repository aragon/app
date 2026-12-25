'use client';

import { ChainEntityType, IconType, invariant } from '@aragon/gov-ui-kit';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
    type ISafeSettledExecution,
    isNotExecutableError,
    isUserRejectionError,
    SafeExecutionPendingError,
    SafeExecutionResult,
    SafeOperationError,
    safeTransactionOperationUtils,
} from '../../utils/safeTransactionOperationUtils';
import { safeTransactionUtils } from '../../utils/safeTransactionUtils';
import type { ISafeExecuteTransactionDialogProps } from './safeExecuteTransactionDialog.api';

const translationKey = 'app.safe.safeExecuteTransactionDialog';
const sharedKey = 'app.shared.transactionDialog';

const analyticsFlow = 'safe_transaction_execute';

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
    const { hash: pendingHash, submittedAt } =
        usePendingTransaction(intentId) ?? {};

    const [initialHash] = useState(pendingHash);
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
    const [isExecuted, setIsExecuted] = useState(false);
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
            refresh();
        }
    };

    const registerSubmitted = (hash: Hex) =>
        pendingTransactionManager.registerSubmitted(intentId, {
            hash,
            chainId,
        });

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

        if (isNonceUsed) {
            setIsExecuted(true);
        }

        // An execution sent twice, or followed again by a reopened dialog, is settled once.
        const { hash } = pendingTransactionManager.get(intentId) ?? {};
        if (hash == null || (!isNonceUsed && hash !== report.hash)) {
            return;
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
        mutationFn: (hash: Hex) =>
            safeTransactionOperationUtils.follow({
                ...reference,
                hash,
                onSubmitted: registerSubmitted,
            }),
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
                        sent.result ===
                            SafeExecutionResult.CONTRACT_WALLET_UNSUPPORTED
                            ? 'contractWalletUnsupported'
                            : 'notExecutable',
                    );
                }

                return sent.hash;
            } catch (error: unknown) {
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
    });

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

    const handleConfirmAction = (params?: ITransactionDialogActionParams) => {
        if (followMutation.isIdle && initialHash != null) {
            followMutation.mutate(initialHash);
            return;
        }

        if (isSlow) {
            open(ApplicationDialogId.RETRY_TRANSACTION_WARNING, {
                params: { onRetry: () => send(params) },
                stack: true,
            });
            return;
        }

        send(params);
    };

    // An execution sent before the dialog opened skips the steps before its confirmation.
    const prepareState =
        activeStep === TransactionDialogStep.PREPARE
            ? prepareMutation.status
            : 'success';
    const signState =
        isExecuted || activeStep === TransactionDialogStep.CONFIRM
            ? 'success'
            : sendMutation.status;
    const signActionLabelKey = signActionLabelKeys[signState];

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

    const executionHash = followMutation.data?.hash ?? pendingHash;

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
                    getErrorLabel(sendMutation.error) ??
                    t(`${sharedKey}.step.APPROVE.errorLabel`),
                state: signState,
                action: send,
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
