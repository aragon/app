'use client';

import { IconType, invariant } from '@aragon/gov-ui-kit';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import type { Network } from '@/shared/api/daoService';
import { SafeServiceKey } from '@/shared/api/safeService';
import {
    type ITransactionDialogStep,
    type ITransactionDialogStepMeta,
    TransactionDialog,
    type TransactionDialogStep,
} from '@/shared/components/transactionDialog';
import type { TransactionStatusState } from '@/shared/components/transactionStatus';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useNetworkSwitch } from '@/shared/hooks/useNetworkSwitch';
import { useStepper } from '@/shared/hooks/useStepper';
import {
    type PlausibleAnalyticsProps,
    plausibleAnalyticsUtils,
} from '@/shared/utils/plausibleAnalyticsUtils';
import { useSafeOperationErrorLabel } from '../../hooks/useSafeOperationErrorLabel';
import {
    type SafeTransactionAnalyticsStep,
    useSafeTransactionAnalytics,
} from '../../hooks/useSafeTransactionAnalytics';
import { useSafeTransactionWarnings } from '../../hooks/useSafeTransactionWarnings';
import {
    type SafeProtocolKit,
    safeProtocolKitUtils,
} from '../../utils/safeProtocolKitUtils';
import {
    type IPreparedSafeTransaction,
    type IReadOwnerAuthorityParams,
    isNotExecutableError,
    isUserRejectionError,
    SafeOperationError,
    SafeSignatureSubmission,
    safeTransactionOperationUtils,
} from '../../utils/safeTransactionOperationUtils';
import { safeTransactionUtils } from '../../utils/safeTransactionUtils';
import { SafeTransactionPreview } from '../safeTransactionPreview';

export interface ISafeSignatureDialogProps {
    /**
     * What the signature does: it creates a transaction, rejects the one of a nonce, or approves one. Only the texts
     * follow from it.
     */
    action: 'create' | 'reject' | 'approve';
    /**
     * Whether the transaction is already queued, so the signature is added to it instead of queueing it.
     */
    isQueued: boolean;
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe.
     */
    safeAddress: string;
    /**
     * Builds or reads the transaction from the current state of the Safe. Called when the dialog opens and again right
     * before the wallet is asked to sign.
     */
    prepare: (
        params: IReadOwnerAuthorityParams,
    ) => Promise<IPreparedSafeTransaction>;
    /**
     * Analytics props of the attempt, next to the network.
     */
    getAnalyticsProps: (
        prepared: IPreparedSafeTransaction,
    ) => PlausibleAnalyticsProps;
    /**
     * Called once the service holds the signature, also when the dialog was closed in the meantime, and when the
     * transaction can no longer be executed.
     */
    onSafeStateChange?: () => void;
    /**
     * Called when the dialog is left, with whether the signature reached the service or may have.
     */
    onClose: (isSubmitted: boolean) => void;
}

type SafeSignatureStep = 'PREPARE_SIGNATURE' | 'SIGN' | 'SUBMIT';

const translationKey = 'app.safe.safeSignatureDialog';
const sharedKey = 'app.shared.transactionDialog';

/**
 * Time after which a submission can be left to finish in the background, the same as for the indexing step.
 */
const slowSubmissionTimeout = 14_000;

const signActionLabelKeys: Partial<Record<TransactionStatusState, string>> = {
    idle: `${translationKey}.step.sign.label`,
    pending: `${sharedKey}.footer.approve.pending`,
    error: `${sharedKey}.footer.approve.error`,
};

/**
 * Has a Safe owner sign a transaction and hands the signature to the Safe transaction service, in three steps: prepare,
 * sign and submit. Queueing, rejecting and approving a transaction all share it.
 */
export const SafeSignatureDialog: React.FC<ISafeSignatureDialogProps> = (
    props,
) => {
    const {
        action,
        isQueued,
        network,
        safeAddress,
        prepare,
        getAnalyticsProps,
        onSafeStateChange,
        onClose,
    } = props;

    const { address: owner } = useWalletAccount();
    invariant(owner != null, 'SafeSignatureDialog: a wallet must be connected');

    const { t } = useTranslations();
    const queryClient = useQueryClient();
    const analytics = useSafeTransactionAnalytics();
    const getErrorLabel = useSafeOperationErrorLabel();
    const { requiredChainId: chainId, withNetworkSwitch } = useNetworkSwitch({
        network,
    });
    const stepper = useStepper<
        ITransactionDialogStepMeta,
        SafeSignatureStep | TransactionDialogStep
    >({ initialActiveStep: 'PREPARE_SIGNATURE' });

    const [prepared, setPrepared] = useState<IPreparedSafeTransaction>();
    const [isSlow, setIsSlow] = useState(false);

    const analyticsFlow = isQueued
        ? 'safe_transaction_sign'
        : 'safe_transaction_create';

    const prepareWith = async (protocolKit: SafeProtocolKit) => {
        // The app cannot produce the signature of a contract wallet.
        if (
            await safeTransactionOperationUtils.isContractWallet(owner, chainId)
        ) {
            throw new SafeOperationError('contractWalletUnsupported');
        }

        const value = await prepare({ protocolKit, owner });
        setPrepared(value);

        return value;
    };

    const refresh = () => {
        void queryClient.invalidateQueries({
            queryKey: [SafeServiceKey.SAFE_PENDING_TRANSACTIONS],
        });
        onSafeStateChange?.();
    };

    const refreshIfNotExecutable = (error: unknown) => {
        if (isNotExecutableError(error)) {
            refresh();
        }
    };

    // Approved outside this dialog, so the backend may not have stored it yet.
    const finishApproved = async (value: IPreparedSafeTransaction) => {
        await safeTransactionOperationUtils.sync({
            network,
            safeAddress,
            safeTxHash: value.transaction.safeTxHash,
        });
        refresh();
    };

    const prepareMutation = useMutation({
        mutationFn: async () =>
            prepareWith(
                await safeProtocolKitUtils.initReadOnly({
                    chainId,
                    safeAddress,
                }),
            ),
        onSuccess: (value) =>
            value.isApproved
                ? finishApproved(value)
                : stepper.updateActiveStep('SIGN'),
        onError: refreshIfNotExecutable,
    });

    const signMutation = useMutation({
        mutationFn: async (reviewed: IPreparedSafeTransaction) => {
            let step: SafeTransactionAnalyticsStep = 'check';
            analytics.start(
                analyticsFlow,
                { network, ...getAnalyticsProps(reviewed) },
                plausibleAnalyticsUtils.getPrivateProps({
                    network,
                    address: safeAddress,
                    safeTxHash: reviewed.transaction.safeTxHash,
                }),
            );

            try {
                await new Promise<void>((resolve, reject) =>
                    withNetworkSwitch(resolve, reject),
                );
                const protocolKit = await safeProtocolKitUtils.initForOwner({
                    owner,
                    chainId,
                    safeAddress,
                });
                // The queue can change while the dialog is open, so the transaction is prepared again: a new one takes
                // the nonce that is free now.
                const value = await prepareWith(protocolKit);

                if (value.isApproved) {
                    return { prepared: value };
                }

                step = 'sign';
                const signature = await safeTransactionOperationUtils.sign({
                    protocolKit,
                    owner,
                    safeTransaction: value.safeTransaction,
                    chainId,
                });

                return {
                    prepared: value,
                    submission: {
                        network,
                        safeAddress,
                        safeTxHash: value.transaction.safeTxHash,
                        safeTransaction: value.safeTransaction,
                        owner,
                        signature,
                    },
                };
            } catch (error: unknown) {
                analytics.failOnError(
                    analyticsFlow,
                    error,
                    isUserRejectionError(error),
                    { step },
                );
                throw error;
            }
        },
        onSuccess: (value) => {
            if (value.submission != null) {
                stepper.updateActiveStep('SUBMIT');
                return;
            }

            analytics.fail(analyticsFlow, {
                step: 'check',
                status: 'already_confirmed',
            });

            return finishApproved(value.prepared);
        },
        onError: refreshIfNotExecutable,
    });
    const signedSubmission = signMutation.data?.submission;

    // A retry sends the same signature again, which the service stores once.
    const submitMutation = useMutation({
        mutationFn: async (
            submission: NonNullable<typeof signedSubmission>,
        ) => {
            const result = isQueued
                ? await safeTransactionOperationUtils.confirm(submission)
                : await safeTransactionOperationUtils.propose(submission);

            return result === SafeSignatureSubmission.UNCERTAIN
                ? safeTransactionOperationUtils.waitForSubmission(submission)
                : result;
        },
        onSuccess: (result) => {
            if (result === SafeSignatureSubmission.ACCEPTED) {
                analytics.succeed(analyticsFlow);
                refresh();
            }
        },
        onError: (error) =>
            analytics.failOnError(analyticsFlow, error, false, {
                step: 'submit',
            }),
    });

    const { isPending: isSubmitting } = submitMutation;

    useEffect(() => {
        if (!isSubmitting) {
            return;
        }

        const timeout = setTimeout(
            () => setIsSlow(true),
            slowSubmissionTimeout,
        );

        return () => {
            clearTimeout(timeout);
            setIsSlow(false);
        };
    }, [isSubmitting]);

    const isUncertain =
        submitMutation.data === SafeSignatureSubmission.UNCERTAIN;
    const isComplete =
        prepared?.isApproved === true ||
        submitMutation.data === SafeSignatureSubmission.ACCEPTED;

    const signState = isComplete ? 'success' : signMutation.status;
    const failedCheckLabel = getErrorLabel(signMutation.error);
    // A failed check never reached the wallet, so the button says "Retry", the default of the footer.
    const signActionLabelKey =
        failedCheckLabel == null ? signActionLabelKeys[signState] : undefined;

    const submitState = isComplete
        ? 'success'
        : isUncertain
          ? 'warning'
          : submitMutation.status;

    const steps: ITransactionDialogStep<SafeSignatureStep>[] = [
        {
            id: 'PREPARE_SIGNATURE',
            order: 0,
            meta: {
                label: t(`${sharedKey}.step.PREPARE.label`),
                errorLabel:
                    getErrorLabel(prepareMutation.error) ??
                    t(`${sharedKey}.step.PREPARE.errorLabel`),
                state: isComplete ? 'success' : prepareMutation.status,
                action: (params) =>
                    prepareMutation.mutate(undefined, {
                        onError: params?.onError,
                    }),
                auto: true,
            },
        },
        {
            id: 'SIGN',
            order: 1,
            meta: {
                label: t(`${translationKey}.step.sign.label`),
                errorLabel: isUserRejectionError(signMutation.error)
                    ? t(`${sharedKey}.step.APPROVE.errorLabel`)
                    : (failedCheckLabel ??
                      t(`${translationKey}.step.sign.errorLabel`)),
                state: signState,
                action: (params) =>
                    prepared != null &&
                    signMutation.mutate(prepared, {
                        onError: params?.onError,
                    }),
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
            id: 'SUBMIT',
            order: 2,
            meta: {
                label: t(`${translationKey}.step.submit.label`),
                errorLabel: t(`${translationKey}.step.submit.errorLabel`),
                warningLabel: t(`${sharedKey}.step.CONFIRM.warningLabel`),
                state: submitState,
                action: (params) =>
                    signedSubmission != null &&
                    submitMutation.mutate(signedSubmission, {
                        onError: params?.onError,
                    }),
                actionLabel: isUncertain
                    ? t(`${sharedKey}.footer.retry`)
                    : undefined,
                auto: true,
            },
        },
    ];

    const handleClose = () => onClose(isSubmitting || submitMutation.isSuccess);

    // The content of a new transaction was just composed by the owner, so it shows no warnings.
    const warnings = useSafeTransactionWarnings({
        network,
        safeAddress,
        transaction:
            isQueued && !isComplete ? prepared?.transaction : undefined,
    });

    const isDraft = !isQueued && !isComplete;
    const isRejection =
        action === 'reject' ||
        (prepared != null &&
            safeTransactionUtils.isRejection({
                safeTxHash: prepared.transaction.safeTxHash,
                nonce: prepared.transaction.nonce,
                safeAddress,
                chainId,
            }));

    return (
        <TransactionDialog<SafeSignatureStep>
            completion={{
                label: t(`${translationKey}.done`),
                onClick: handleClose,
            }}
            customSteps={steps}
            description={t(`${translationKey}.${action}.description`)}
            disableCancel={isComplete || (isSubmitting && !isSlow)}
            dismissLabel={
                isSlow ? t(`${sharedKey}.footer.proceedAnyway`) : undefined
            }
            hasWarning={warnings.length > 0}
            isComplete={isComplete}
            mode="custom"
            network={network}
            onDismiss={handleClose}
            statusBeforeChildren={false}
            stepper={stepper}
            submitLabel={t(`${translationKey}.${action}.title`)}
            title={t(`${translationKey}.${action}.title`)}
        >
            <SafeTransactionPreview
                isDraft={isDraft}
                isRejection={isRejection}
                network={network}
                safeAddress={safeAddress}
                transaction={prepared?.transaction}
                warnings={warnings}
            />
        </TransactionDialog>
    );
};
