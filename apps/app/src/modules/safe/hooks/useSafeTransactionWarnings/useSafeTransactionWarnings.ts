import { useLastSafeTransactionSimulation } from '@/modules/governance/api/actionSimulationService';
import type { Network } from '@/shared/api/daoService';
import type { ISafeMultisigTransaction } from '@/shared/api/safeService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { safeTransactionUtils } from '../../utils/safeTransactionUtils';
import {
    SafeTransactionWarning,
    safeTransactionWarningUtils,
} from '../../utils/safeTransactionWarningUtils';

export interface IUseSafeTransactionWarningsParams {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe the transaction belongs to.
     */
    safeAddress: string;
    /**
     * Queued transaction to warn about, undefined when there is none or it is not known yet.
     */
    transaction?: ISafeMultisigTransaction;
}

/**
 * Warnings about a queued Safe transaction: the ones about its content, and the failure of its last simulation.
 */
export const useSafeTransactionWarnings = (
    params: IUseSafeTransactionWarningsParams,
): SafeTransactionWarning[] => {
    const { network, safeAddress, transaction } = params;

    const { id: chainId, tenderlySupport } = networkDefinitions[network];

    // A rejection performs no action, so it is never simulated.
    const isSimulated =
        tenderlySupport &&
        transaction != null &&
        !safeTransactionUtils.isRejection({
            safeTxHash: transaction.safeTxHash,
            nonce: transaction.nonce,
            safeAddress,
            chainId,
        });

    const { data: lastSimulation } = useLastSafeTransactionSimulation(
        {
            urlParams: {
                network,
                safeAddress,
                safeTxHash: transaction?.safeTxHash ?? '',
            },
        },
        { enabled: isSimulated },
    );

    if (transaction == null) {
        return [];
    }

    return [
        ...safeTransactionWarningUtils.getWarnings(transaction),
        ...(lastSimulation?.status === 'failed'
            ? [SafeTransactionWarning.LIKELY_TO_FAIL]
            : []),
    ];
};
