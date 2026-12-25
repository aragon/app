import type {
    ISafeLifecycleSafe,
    ISafeLifecycleWallet,
} from '@/modules/safe/types';
import { safeTransactionLifecycleUtils } from '@/modules/safe/utils/safeTransactionLifecycleUtils';
import { SppProposalType } from '@/plugins/sppPlugin/types';
import type { ISafeMultisigTransaction } from '@/shared/api/safeService';
import type { ISafeMultisigBodyReport } from '../../hooks/useSafeMultisigBodyState';
import { generateSafeInfo } from './safeInfo';
import { generateSafeMultisigTransaction } from './safeMultisigTransaction';

interface IGenerateSafeBodyReportParams
    extends Partial<
        Omit<ISafeMultisigBodyReport, 'transaction' | 'lifecycle'>
    > {
    /**
     * Fields of the queued transaction.
     */
    transaction?: Partial<ISafeMultisigTransaction>;
    /**
     * Safe the transaction belongs to.
     */
    safe?: Omit<ISafeLifecycleSafe, 'chainId'>;
    /**
     * Connected wallet.
     */
    wallet?: ISafeLifecycleWallet;
}

/**
 * Report of a Safe body with the lifecycle the rules give it, so that a case states facts and never an outcome the
 * rules would not reach.
 */
export const generateSafeBodyReport = (
    params: IGenerateSafeBodyReportParams = {},
): ISafeMultisigBodyReport => {
    const {
        transaction: transactionFields,
        safe = generateSafeInfo(),
        wallet,
        ...report
    } = params;

    const transaction = generateSafeMultisigTransaction(transactionFields);

    return {
        transaction,
        report: {
            proposalId: BigInt(1),
            stageId: 1,
            resultType: SppProposalType.APPROVAL,
            tryAdvance: false,
        },
        lifecycle: safeTransactionLifecycleUtils.getLifecycle({
            transaction,
            safe: { ...safe, chainId: 1 },
            competitors: [],
            wallet,
            hasPendingExecution: false,
        }),
        hasNonceCompetition: false,
        ...report,
    };
};
