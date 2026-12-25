import { invariant } from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import {
    type ISafeMultisigTransaction,
    SafeServiceKey,
} from '@/shared/api/safeService';
import {
    type ITransactionDialogStepMeta,
    TransactionDialog,
    type TransactionDialogStep,
} from '@/shared/components/transactionDialog';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useStepper } from '@/shared/hooks/useStepper';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { SafeTransactionPreview } from '../../components/safeTransactionPreview';
import { useSafeOperationErrorLabel } from '../../hooks/useSafeOperationErrorLabel';
import { useSafeTransactionWarnings } from '../../hooks/useSafeTransactionWarnings';
import { safeProtocolKitUtils } from '../../utils/safeProtocolKitUtils';
import {
    type IPreparedSafeTransaction,
    type IReadOwnerAuthorityParams,
    safeTransactionOperationUtils,
} from '../../utils/safeTransactionOperationUtils';
import { safeTransactionUtils } from '../../utils/safeTransactionUtils';
import type { ISafeApproveTransactionDialogParams } from './safeApproveTransactionDialog.api';

export interface ISafeApproveTransactionDialogOnchainProps
    extends ISafeApproveTransactionDialogParams {
    /**
     * ID of the dialog, the only one closed by its actions.
     */
    dialogId: string;
    /**
     * Reads the transaction and checks that the owner can still approve it.
     */
    prepare: (
        params: IReadOwnerAuthorityParams,
    ) => Promise<IPreparedSafeTransaction>;
}

const translationKey = 'app.safe.safeSignatureDialog';

/**
 * Approves a queued Safe transaction with an onchain `approveHash`, for a contract wallet.
 */
export const SafeApproveTransactionDialogOnchain: React.FC<
    ISafeApproveTransactionDialogOnchainProps
> = (props) => {
    const {
        dialogId,
        action,
        network,
        safeAddress,
        safeTxHash,
        prepare,
        onSafeStateChange,
    } = props;

    const { address: owner } = useWalletAccount();
    invariant(
        owner != null,
        'SafeApproveTransactionDialogOnchain: a wallet must be connected.',
    );

    const { t } = useTranslations();
    const queryClient = useQueryClient();
    const getErrorLabel = useSafeOperationErrorLabel();
    const stepper = useStepper<
        ITransactionDialogStepMeta,
        TransactionDialogStep
    >();
    const [transaction, setTransaction] = useState<ISafeMultisigTransaction>();
    const [isApproved, setIsApproved] = useState(false);
    const warnings = useSafeTransactionWarnings({
        network,
        safeAddress,
        transaction: isApproved ? undefined : transaction,
    });

    const { id: chainId } = networkDefinitions[network];

    const prepareTransaction = async () => {
        const protocolKit = await safeProtocolKitUtils.initReadOnly({
            chainId,
            safeAddress,
        });
        const prepared = await prepare({ protocolKit, owner });
        setTransaction(prepared.transaction);

        return safeTransactionOperationUtils.buildApproveHashRequest({
            safeAddress,
            safeTxHash,
        });
    };

    // The service indexes the approval some time after it is mined, and the lists show it only then.
    const handleSuccess = async () => {
        setIsApproved(true);
        await safeTransactionOperationUtils.waitForSubmission({
            network,
            safeAddress,
            safeTxHash,
            owner,
        });
        void queryClient.invalidateQueries({
            queryKey: [SafeServiceKey.SAFE_PENDING_TRANSACTIONS],
        });
        onSafeStateChange?.();
    };

    const isRejection =
        transaction != null &&
        safeTransactionUtils.isRejection({
            safeTxHash,
            nonce: transaction.nonce,
            safeAddress,
            chainId,
        });

    return (
        <TransactionDialog
            analytics={{
                flow: 'safe_transaction_sign',
                transactionTypeEvent: 'safe_approve_hash',
                privateProps: plausibleAnalyticsUtils.getPrivateProps({
                    network,
                    address: safeAddress,
                    safeTxHash,
                }),
            }}
            description={t(`${translationKey}.${action}.onchainDescription`)}
            dialogId={dialogId}
            getPrepareErrorLabel={getErrorLabel}
            hasWarning={warnings.length > 0}
            network={network}
            onSuccess={handleSuccess}
            prepareTransaction={prepareTransaction}
            stepper={stepper}
            submitLabel={t(`${translationKey}.${action}.title`)}
            successLink={{ label: t(`${translationKey}.done`) }}
            title={t(`${translationKey}.${action}.title`)}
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
