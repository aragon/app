'use client';

import { invariant } from '@aragon/gov-ui-kit';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { SafeSignatureDialog } from '../../components/safeSignatureDialog';
import { useIsContractWallet } from '../../hooks/useIsContractWallet';
import {
    type IPreparedSafeTransaction,
    type IReadOwnerAuthorityParams,
    safeTransactionOperationUtils,
} from '../../utils/safeTransactionOperationUtils';
import { safeTransactionUtils } from '../../utils/safeTransactionUtils';
import type { ISafeApproveTransactionDialogProps } from './safeApproveTransactionDialog.api';
import { SafeApproveTransactionDialogOnchain } from './safeApproveTransactionDialogOnchain';

/**
 * Adds the approval of the connected owner to a queued Safe transaction: a message signature, or an onchain transaction
 * for a contract wallet, which cannot sign a message.
 */
export const SafeApproveTransactionDialog: React.FC<
    ISafeApproveTransactionDialogProps
> = (props) => {
    const { location } = props;

    invariant(
        location.params != null,
        'SafeApproveTransactionDialog: required parameters must be set.',
    );

    const { action, network, safeAddress, safeTxHash, onSafeStateChange } =
        location.params;

    const { close } = useDialogContext();
    const { address } = useWalletAccount();
    const isContractWallet = useIsContractWallet({ address, network });

    const prepare = (params: IReadOwnerAuthorityParams) =>
        safeTransactionOperationUtils.prepareApproval({
            ...params,
            network,
            safeAddress,
            safeTxHash,
        });

    const getAnalyticsProps = (prepared: IPreparedSafeTransaction) => ({
        confirmations:
            safeTransactionUtils.countCurrentOwnerApprovals(prepared),
        confirmationsRequired: prepared.threshold,
    });

    if (isContractWallet) {
        return (
            <SafeApproveTransactionDialogOnchain
                dialogId={location.id}
                prepare={prepare}
                {...location.params}
            />
        );
    }

    return (
        <SafeSignatureDialog
            action={action}
            getAnalyticsProps={getAnalyticsProps}
            isQueued={true}
            network={network}
            onClose={() => close(location.id)}
            onSafeStateChange={onSafeStateChange}
            prepare={prepare}
            safeAddress={safeAddress}
        />
    );
};
