import { ChainEntityType, IconType } from '@aragon/gov-ui-kit';
import { useMutation } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApplicationDialogId } from '@/modules/application/constants/applicationDialogId';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { Network } from '@/shared/api/daoService';
import { useTransactionStatus } from '@/shared/api/transactionService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { useNetworkSwitch } from '@/shared/hooks/useNetworkSwitch';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import { buildIntentId } from '@/shared/utils/pendingTransactionManager';
import {
    type PlausibleAnalyticsEventName,
    type PlausibleAnalyticsProps,
    plausibleAnalyticsUtils,
} from '@/shared/utils/plausibleAnalyticsUtils';
import type {
    ITransactionStatusStepMetaAddon,
    TransactionStatusState,
} from '../transactionStatus';
import { useTranslations } from '../translationsProvider';
import {
    type ITransactionDialogProps,
    TransactionDialogStep,
} from './transactionDialog.api';
import { TransactionDialogFooter } from './transactionDialogFooter';
import { TransactionDialogShell } from './transactionDialogShell';
import { transactionDialogUtils } from './transactionDialogUtils';
import { useManagedTransaction } from './useManagedTransaction';

const indexingStepInterval = 1000;

// How long a broadcast transaction may stay unconfirmed before the confirm step surfaces a warning.
// Wallet-priced transactions normally land within a few blocks, so 90s already signals something is
// off. The warning is non-terminal — receipt polling never stops, a late receipt still completes the
// dialog, and the retry is gated behind an explicit confirmation — so a congestion-delayed inclusion
// only shows guidance early, it is never failed or interrupted.
const confirmStepTimeout = 90_000;

export const ManagedTransactionController = <TCustomStepId extends string>(
    props: ITransactionDialogProps<TCustomStepId>,
) => {
    const {
        title,
        description,
        intent,
        customSteps,
        transactionInfo,
        stepper,
        submitLabel,
        successLink,
        dialogId,
        onProceedAnyway,
        preventCloseWhileBusy = false,
        children,
        prepareTransaction,
        getPrepareErrorLabel,
        onCancelClick,
        verifyReceipt,
        onSuccess,
        onIndexed,
        network = Network.ETHEREUM_MAINNET,
        transactionType,
        analytics,
        indexingFallbackUrl,
        disableCancel,
        hasWarning,
    } = props;
    const {
        activeStep,
        steps,
        activeStepIndex,
        nextStep,
        updateActiveStep,
        updateSteps,
    } = stepper;
    const activeStepInfo =
        activeStep != null ? steps[activeStepIndex] : undefined;

    const { t } = useTranslations();
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    const { open, close, updateOptions } = useDialogContext();

    // Make the onSuccess property stable to only trigger it once on transaction success
    const onSuccessRef = useRef(onSuccess);
    const analyticsRef = useRef(analytics);
    analyticsRef.current = analytics;

    // Guard so onIndexed fires exactly once: react-query polling yields new status-object
    // identities on re-render, so without this the indexed effect would refire.
    const onIndexedFiredRef = useRef(false);
    const confirmedAnalyticsFiredRef = useRef(false);
    const terminalAnalyticsFiredRef = useRef(false);

    const failedAnalyticsFiredRef = useRef(false);
    const { address } = useWalletAccount();
    const { buildEntityUrl } = useDaoChain({ network });
    const {
        requiredChainId,
        isCrossNetworkTransaction,
        networkName: transactionNetworkName,
        switchChainStatus,
        withNetworkSwitch,
    } = useNetworkSwitch({ network });

    // Hash of the transaction sent, read by the analytics callbacks without changing their identity.
    const hashRef = useRef<string>(undefined);

    const trackTransactionAnalytics = useCallback(
        (
            eventName: Extract<
                PlausibleAnalyticsEventName,
                `transaction_${string}`
            >,
            props?: PlausibleAnalyticsProps,
        ) => {
            if (analyticsRef.current == null) {
                return;
            }

            const { privateProps, ...analyticsProps } = analyticsRef.current;
            // A start sends a new transaction: a hash known then is the previous attempt's.
            const transactionHash =
                eventName === 'transaction_start' ? undefined : hashRef.current;

            plausibleAnalyticsUtils.track(
                eventName,
                {
                    ...analyticsProps,
                    network,
                    chainId: requiredChainId,
                    ...props,
                },
                transactionHash == null
                    ? privateProps
                    : { ...privateProps, transactionHash },
            );
        },
        [network, requiredChainId],
    );

    const trackTransactionFailure = useCallback(
        (error: unknown, stepId?: string) => {
            if (failedAnalyticsFiredRef.current) {
                return;
            }

            failedAnalyticsFiredRef.current = true;
            trackTransactionAnalytics('transaction_failed', {
                step: stepId,
                errorClass: transactionDialogUtils.getErrorClass(error),
            });
        },
        [trackTransactionAnalytics],
    );
    const handleTransactionError = useCallback(
        (stepId?: string) =>
            (error: unknown, context?: Record<string, unknown>) => {
                trackTransactionFailure(error, stepId);
                transactionDialogUtils.monitorTransactionError(error, {
                    stepId,
                    from: address,
                    ...context,
                });
            },
        [address, trackTransactionFailure],
    );

    const {
        mutate: prepareTransactionMutate,
        status: prepareTransactionStatus,
        data: transaction,
        error: prepareError,
    } = useMutation({ mutationFn: prepareTransaction, onSuccess: nextStep });
    const prepareErrorLabel =
        prepareError == null ? undefined : getPrepareErrorLabel?.(prepareError);

    // Resume identity: explicit `intent.id` when the calldata is non-deterministic (e.g. proposals),
    // otherwise derived from the prepared transaction, which is stable for the same action.
    const intentId = useMemo(
        () =>
            intent?.id ??
            (transaction != null && address != null
                ? buildIntentId({
                      from: address,
                      chainId: requiredChainId,
                      to: transaction.to,
                      data: transaction.data,
                      value: transaction.value,
                  })
                : undefined),
        [intent?.id, transaction, address, requiredChainId],
    );

    // Stored with the pending transaction so duplicate detection can scope by type + context. Left
    // undefined when there is nothing to scope by (e.g. inline transactions).
    const transactionMeta = useMemo(
        () =>
            transactionType != null || intent?.scope != null
                ? { type: transactionType, scope: intent?.scope }
                : undefined,
        [transactionType, intent?.scope],
    );
    const {
        approveState,
        hash,
        submittedAt,
        sendError,
        resumeTarget,
        receipt,
        send,
        resend,
        reset,
    } = useManagedTransaction(intentId, transactionMeta, requiredChainId);
    hashRef.current = hash;
    const {
        data: txReceipt,
        status: waitTxStatus,
        fetchStatus: waitTxFetchStatus,
        error: receiptError,
    } = receipt;
    const isReceiptRefused =
        waitTxStatus === 'success' && verifyReceipt?.(txReceipt) === false;
    const waitTxError = useMemo(
        () =>
            isReceiptRefused
                ? new Error(
                      'TransactionDialog: the mined transaction did not have the expected effect.',
                  )
                : receiptError,
        [isReceiptRefused, receiptError],
    );

    // Flips once the transaction has been unconfirmed for longer than the confirm-step timeout,
    // computed from the broadcast timestamp so a resumed long-stuck transaction warns immediately.
    // A new hash (fresh attempt) resets the flag and starts a new window.
    const [isConfirmTimedOut, setIsConfirmTimedOut] = useState(false);
    const isAwaitingConfirmation =
        hash != null &&
        waitTxStatus === 'pending' &&
        waitTxFetchStatus === 'fetching';

    useEffect(() => {
        if (!isAwaitingConfirmation) {
            setIsConfirmTimedOut(false);
            return;
        }
        const elapsed = Date.now() - (submittedAt ?? Date.now());
        const timer = setTimeout(
            () => setIsConfirmTimedOut(true),
            Math.max(confirmStepTimeout - elapsed, 0),
        );

        return () => clearTimeout(timer);
    }, [isAwaitingConfirmation, submittedAt]);

    // Stuck-transaction frequency is a signal worth watching (e.g. chain RPCs accepting underpriced
    // transactions) — log the timeout so it is visible in monitoring.
    useEffect(() => {
        if (!isConfirmTimedOut) {
            return;
        }
        monitoringUtils.logMessage(
            'transactionDialog: transaction confirmation timed out',
            {
                level: 'warning',
                context: { hash, chainId: requiredChainId, transactionType },
            },
        );
    }, [isConfirmTimedOut, hash, requiredChainId, transactionType]);

    const isIndexing = activeStep === TransactionDialogStep.INDEXING;

    // Using the `!` operator here as this hook is only enabled when the hash and transactionType are defined
    const indexingUrlParams = { network, transactionHash: hash! };
    const indexingParams = {
        urlParams: indexingUrlParams,
        queryParams: { type: transactionType! },
    };
    const { data: transactionStatus } = useTransactionStatus(indexingParams, {
        enabled: waitTxStatus === 'success' && isIndexing,
        refetchInterval: ({ state }) =>
            state.data?.isProcessed ? false : indexingStepInterval,
    });

    // Fire onIndexed exactly once when the backend reports the transaction as indexed. The
    // fired-ref guard makes re-renders and callback identity changes no-ops after the first call.
    const isTransactionIndexed = transactionStatus?.isProcessed === true;
    const indexedProposalSlug = transactionStatus?.slug;

    useEffect(() => {
        if (!isTransactionIndexed || onIndexedFiredRef.current) {
            return;
        }

        onIndexedFiredRef.current = true;
        trackTransactionAnalytics('transaction_end', { status: 'indexed' });
        onIndexed?.({ slug: indexedProposalSlug });
    }, [
        isTransactionIndexed,
        indexedProposalSlug,
        onIndexed,
        trackTransactionAnalytics,
    ]);

    const handleSendTransaction = useCallback(() => {
        const onError = handleTransactionError(TransactionDialogStep.APPROVE);

        // No prepared transaction = a resumed dialog that skipped prepare: re-send the stored
        // request, or surface a failure if there is none (e.g. lost after a reload).
        if (transaction == null) {
            if (resend()) {
                trackTransactionAnalytics('transaction_start', {
                    attemptKind: 'resume',
                });
                return;
            }

            onError(
                new Error(
                    'TransactionDialog: no prepared transaction and nothing to re-send.',
                ),
            );
            return;
        }

        // With a prepared transaction the id is always derivable; a missing one means no connection.
        if (intentId == null) {
            onError(
                new Error(
                    'TransactionDialog: cannot identify the action to send (wallet not connected).',
                ),
            );
            return;
        }

        trackTransactionAnalytics('transaction_start', { attemptKind: 'new' });

        // Pin to the required chain so wagmi rejects instead of silently signing on the wrong one.
        send({ ...transaction, chainId: requiredChainId });
    }, [
        transaction,
        intentId,
        requiredChainId,
        send,
        resend,
        handleTransactionError,
        trackTransactionAnalytics,
    ]);

    const handleRetryTransaction = useCallback(() => {
        if (transaction != null) {
            updateActiveStep(TransactionDialogStep.APPROVE);
            handleSendTransaction();
            return;
        }
        if (resend()) {
            updateActiveStep(TransactionDialogStep.APPROVE);
            return;
        }
        // A reload-resumed dialog has neither a prepared transaction nor a stored request to
        // re-send: discard the stale record and restart the flow so PREPARE rebuilds the request.
        reset();
        updateActiveStep(TransactionDialogStep.PREPARE);
    }, [transaction, resend, reset, updateActiveStep, handleSendTransaction]);

    // Re-sending while the previous transaction may still be mined risks executing the action twice —
    // gate the retry behind an explicit confirmation (mirrors the duplicate-proposal override).
    const handleConfirmStepAction = useCallback(() => {
        if (isConfirmTimedOut) {
            open(ApplicationDialogId.RETRY_TRANSACTION_WARNING, {
                params: { onRetry: handleRetryTransaction },
                stack: true,
            });
            return;
        }
        handleRetryTransaction();
    }, [isConfirmTimedOut, open, handleRetryTransaction]);

    const approveStepAction = useCallback(
        () => withNetworkSwitch(handleSendTransaction),
        [withNetworkSwitch, handleSendTransaction],
    );
    const transactionStepActions: Record<TransactionDialogStep, () => void> =
        useMemo(
            () => ({
                [TransactionDialogStep.PREPARE]: prepareTransactionMutate,
                [TransactionDialogStep.APPROVE]: approveStepAction,
                [TransactionDialogStep.CONFIRM]: handleConfirmStepAction,
                [TransactionDialogStep.INDEXING]: () => {
                    // noOp needed as react query will refetch the transaction status
                },
            }),
            [
                prepareTransactionMutate,
                approveStepAction,
                handleConfirmStepAction,
            ],
        );

    // Let a managed send win over the chain-switch state: a resumed pending/submitted action must not
    // look idle (which would invite a duplicate re-send) just because the wallet is on another chain.
    const approveStepStatus =
        isCrossNetworkTransaction && approveState === 'idle'
            ? switchChainStatus
            : approveState;
    const indexingStepStatus = transactionStatus?.isProcessed
        ? 'success'
        : isIndexing
          ? 'pending'
          : 'idle';
    // A long-unconfirmed transaction surfaces as a warning (possibly stuck) instead of an endless
    // spinner; a receipt result arriving later still wins over the timeout.
    const confirmQueryStatus = transactionDialogUtils.queryToStepState(
        isReceiptRefused ? 'error' : waitTxStatus,
        waitTxFetchStatus,
    );
    const confirmStepStatus =
        isConfirmTimedOut && confirmQueryStatus === 'pending'
            ? 'warning'
            : confirmQueryStatus;
    const transactionStepStates: Record<
        TransactionDialogStep,
        TransactionStatusState
    > = useMemo(
        () => ({
            [TransactionDialogStep.PREPARE]: prepareTransactionStatus,
            [TransactionDialogStep.APPROVE]: approveStepStatus,
            [TransactionDialogStep.CONFIRM]: confirmStepStatus,
            [TransactionDialogStep.INDEXING]: indexingStepStatus,
        }),
        [
            prepareTransactionStatus,
            approveStepStatus,
            confirmStepStatus,
            indexingStepStatus,
        ],
    );

    const transactionStepAddon: Record<
        TransactionDialogStep,
        ITransactionStatusStepMetaAddon | undefined
    > = useMemo(
        () => ({
            [TransactionDialogStep.PREPARE]: undefined,
            [TransactionDialogStep.APPROVE]: {
                label: t(
                    `app.shared.transactionDialog.step.${TransactionDialogStep.APPROVE}.addon`,
                ),
                icon: IconType.BLOCKCHAIN_WALLET,
            },
            [TransactionDialogStep.CONFIRM]:
                hash != null
                    ? {
                          label: t(
                              `app.shared.transactionDialog.step.${TransactionDialogStep.CONFIRM}.addon`,
                          ),
                          href: buildEntityUrl({
                              type: ChainEntityType.TRANSACTION,
                              id: hash,
                          }),
                      }
                    : undefined,
            [TransactionDialogStep.INDEXING]: undefined,
        }),
        [t, buildEntityUrl, hash],
    );

    // Specific error labels for known low-level errors; the generic per-step label is the fallback.
    const stepErrorLabelKey: Partial<
        Record<TransactionDialogStep, string | undefined>
    > = useMemo(
        () => ({
            [TransactionDialogStep.APPROVE]:
                transactionDialogUtils.getTransactionErrorLabel(sendError),
            [TransactionDialogStep.CONFIRM]:
                transactionDialogUtils.getTransactionErrorLabel(waitTxError),
        }),
        [sendError, waitTxError],
    );

    const transactionSteps = useMemo(() => {
        const stepKeys = Object.keys(
            TransactionDialogStep,
        ) as TransactionDialogStep[];

        const filteredSteps = transactionType
            ? stepKeys
            : stepKeys.filter(
                  (step) => step !== TransactionDialogStep.INDEXING,
              );

        return filteredSteps.map((stepId, index) => ({
            id: stepId,
            order: (customSteps?.length ?? 0) + index,
            meta: {
                label: t(`app.shared.transactionDialog.step.${stepId}.label`),
                errorLabel:
                    stepId === TransactionDialogStep.PREPARE &&
                    prepareErrorLabel != null
                        ? prepareErrorLabel
                        : t(
                              stepErrorLabelKey[stepId] ??
                                  `app.shared.transactionDialog.step.${stepId}.errorLabel`,
                          ),
                warningLabel:
                    stepId === TransactionDialogStep.CONFIRM
                        ? t(
                              `app.shared.transactionDialog.step.${stepId}.warningLabel`,
                          )
                        : undefined,
                state: transactionStepStates[stepId],
                action: transactionStepActions[stepId],
                auto: stepId === TransactionDialogStep.PREPARE,
                addon: transactionStepAddon[stepId],
            },
        }));
    }, [
        transactionType,
        customSteps,
        t,
        prepareErrorLabel,
        stepErrorLabelKey,
        transactionStepStates,
        transactionStepActions,
        transactionStepAddon,
    ]);

    // With `preventCloseWhileBusy`, the wallet prompt also blocks Cancel: signing after it would drop the result.
    const isWalletPromptBlocking =
        preventCloseWhileBusy &&
        activeStepInfo?.id === TransactionDialogStep.APPROVE &&
        activeStepInfo.meta.state === 'pending';
    const isCancelBlocked = disableCancel === true || isWalletPromptBlocking;

    // With `preventCloseWhileBusy`, Escape is ignored while Cancel is blocked or the transaction is in flight
    // (confirmation to the success action), and otherwise closes by `dialogId`.
    const isCloseBlockedRef = useRef(false);
    isCloseBlockedRef.current =
        isCancelBlocked ||
        transactionDialogUtils.isTransactionInFlight(
            activeStepInfo?.id,
            activeStepInfo?.meta.state,
        );

    // Disable outside click for all transaction dialogs, and guard their close when opted in
    useEffect(() => {
        const onClose = () => {
            if (!isCloseBlockedRef.current) {
                close(dialogId);
            }
        };
        updateOptions({
            disableOutsideClick: true,
            ...(preventCloseWhileBusy && { onClose }),
        });
    }, [updateOptions, close, preventCloseWhileBusy, dialogId]);

    useEffect(() => {
        const { state, action, auto } = activeStepInfo?.meta ?? {};

        if (action == null || state !== 'idle' || !auto) {
            return;
        }

        // Use setTimeout to avoid double mutation on dev + StrictMode
        // (see https://github.com/TanStack/query/issues/5341)
        const timeout = setTimeout(
            () =>
                action({ onError: handleTransactionError(activeStepInfo?.id) }),
            100,
        );
        return () => clearTimeout(timeout);
    }, [activeStepInfo, handleTransactionError]);

    // When resuming, mark steps before the target done and non-auto so the dialog never re-sends.
    const allSteps = useMemo(() => {
        const steps = [...(customSteps ?? []), ...transactionSteps];

        if (resumeTarget == null) {
            return steps;
        }

        const targetIndex = steps.findIndex((step) => step.id === resumeTarget);
        return steps.map((step, index) =>
            index < targetIndex
                ? {
                      ...step,
                      meta: {
                          ...step.meta,
                          state: 'success' as const,
                          auto: false,
                      },
                  }
                : step,
        );
    }, [customSteps, transactionSteps, resumeTarget]);

    useEffect(() => updateSteps(allSteps), [allSteps, updateSteps]);

    useEffect(() => {
        if (resumeTarget != null) {
            updateActiveStep(resumeTarget);
        }
    }, [resumeTarget, updateActiveStep]);

    useEffect(() => {
        if (waitTxError) {
            handleTransactionError(TransactionDialogStep.CONFIRM)(waitTxError, {
                transaction,
            });
        }
    }, [waitTxError, transaction, handleTransactionError]);

    useEffect(() => {
        if (waitTxStatus !== 'success' || isReceiptRefused) {
            return;
        }

        if (!confirmedAnalyticsFiredRef.current) {
            confirmedAnalyticsFiredRef.current = true;
            trackTransactionAnalytics('transaction_stage', {
                status: 'confirmed',
            });
        }

        if (transactionType == null && !terminalAnalyticsFiredRef.current) {
            terminalAnalyticsFiredRef.current = true;
            trackTransactionAnalytics('transaction_end', {
                status: 'confirmed',
            });
        }

        onSuccessRef.current?.(txReceipt);
        nextStep();
    }, [
        waitTxStatus,
        isReceiptRefused,
        nextStep,
        txReceipt,
        transactionType,
        trackTransactionAnalytics,
    ]);

    // Advance to confirm once the wallet has signed (the hash appears). Failures go to the subscriber.
    useEffect(() => {
        if (hash != null && activeStep === TransactionDialogStep.APPROVE) {
            nextStep();
        }
    }, [hash, activeStep, nextStep]);

    return (
        <TransactionDialogShell
            description={description}
            footer={
                <TransactionDialogFooter
                    activeStep={activeStepInfo}
                    dialogId={dialogId}
                    disableCancel={isCancelBlocked}
                    hasWarning={hasWarning}
                    indexingFallbackUrl={indexingFallbackUrl}
                    onCancelClick={onCancelClick}
                    onError={handleTransactionError(activeStepInfo?.id)}
                    onProceedAnyway={onProceedAnyway}
                    proposalSlug={transactionStatus?.slug}
                    submitLabel={submitLabel}
                    successLink={successLink}
                    transactionType={transactionType}
                    txReceipt={txReceipt}
                />
            }
            isCrossNetworkTransaction={isCrossNetworkTransaction}
            networkName={transactionNetworkName}
            showConfirmWarning={confirmStepStatus === 'warning'}
            steps={steps}
            title={title}
            transactionInfo={transactionInfo}
        >
            {children}
        </TransactionDialogShell>
    );
};
