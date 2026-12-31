'use client';

import { CardEmptyState, TransactionDetailSummary } from '@aragon/gov-ui-kit';
import type { ITransactionExecution } from '@/modules/finance/api/financeService';
import { TransactionExecutionActions } from '@/modules/finance/components/transactionExecutionActions';
import {
    actionDecodingRefetchInterval,
    maxActionDecodingRequests,
    transactionExecutionUtils,
} from '@/modules/finance/utils/transactionExecutionUtils';
import {
    type ISafeMultisigTransaction,
    SafeServiceError,
    useSafeTransactionActions,
} from '@/shared/api/safeService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { safeTransactionWarningUtils } from '../../utils/safeTransactionWarningUtils';

/**
 * Execution behind a Safe transaction. A Safe transaction still waiting to be executed has no onchain hash nor block.
 */
export type SafeExecutionDetailsTransaction = Pick<
    ITransactionExecution,
    'id' | 'network' | 'fromAddress'
> & {
    /**
     * Number of actions of the Safe transaction, null until the backend has read the transaction.
     */
    actionCount: ITransactionExecution['actionCount'] | null;
    /**
     * Hash of the execution transaction, null while the Safe transaction is pending.
     */
    transactionHash: ITransactionExecution['transactionHash'] | null;
    /**
     * Timestamp of the block the execution was included in, null while the Safe transaction is pending.
     */
    blockTimestamp: ITransactionExecution['blockTimestamp'] | null;
};

export interface ISafeExecutionDetailsProps {
    /**
     * Execution transaction to display.
     */
    transaction: SafeExecutionDetailsTransaction;
    /**
     * Address of the Safe that executed the transaction.
     */
    safeAddress: string;
    /**
     * Hash of the Safe transaction behind the execution.
     */
    safeTxHash: string;
    /**
     * Whether the Safe transaction is the onchain rejection of its nonce, which has no actions to show.
     */
    isRejection?: boolean;
    /**
     * The Safe transaction as queued, whose actions are marked with their warnings. Undefined once executed.
     */
    queuedTransaction?: ISafeMultisigTransaction;
}

const translationKey = 'app.safe.safeExecutionDetails';
const warningKey = 'app.safe.safeTransactionWarning.action';

/**
 * Whether the actions are not found yet but still awaited: the backend reads a transaction executed outside the Safe
 * service only after its execution.
 */
const isAwaitingActions = (state: {
    /**
     * Error of the last read.
     */
    error: Error | null;
    /**
     * Number of reads that failed.
     */
    errorUpdateCount: number;
}) =>
    SafeServiceError.isNotFoundError(state.error) &&
    state.errorUpdateCount < maxActionDecodingRequests;

/**
 * Summary and decoded actions of a Safe execution transaction, or only its decoded actions while the Safe transaction
 * is pending. An onchain rejection has no actions to read and says what it is instead. Like the DAO execution details,
 * it renders no layout of its own.
 */
export const SafeExecutionDetails: React.FC<ISafeExecutionDetailsProps> = (
    props,
) => {
    const {
        transaction,
        safeAddress,
        safeTxHash,
        isRejection,
        queuedTransaction,
    } = props;

    const { t } = useTranslations();

    const {
        data: actionData,
        isLoading: isReadingActions,
        isError,
        error,
        errorUpdateCount,
    } = useSafeTransactionActions(
        {
            urlParams: {
                network: transaction.network,
                address: safeAddress,
                safeTxHash,
            },
        },
        {
            enabled: !isRejection,
            refetchInterval: (query) =>
                isAwaitingActions(query.state)
                    ? actionDecodingRefetchInterval
                    : transactionExecutionUtils.getActionsRefetchInterval(
                          query,
                      ),
        },
    );

    // Between two reads, actions that are still awaited keep loading instead of being reported as an error.
    const isLoading =
        isReadingActions ||
        (actionData == null && isAwaitingActions({ error, errorUpdateCount }));

    // The Safe performs the calls, so the raw-calldata fallback is attributed to it.
    const actions = transactionExecutionUtils.resolveActions(
        actionData,
        safeAddress,
    );

    const actionWarnings =
        queuedTransaction == null
            ? undefined
            : safeTransactionWarningUtils
                  .getActionWarnings(queuedTransaction)
                  .map((warnings) =>
                      warnings.map((warning) => ({
                          message: t(`${warningKey}.${warning}.title`),
                          description: t(
                              `${warningKey}.${warning}.description`,
                          ),
                      })),
                  );

    const chainId = networkDefinitions[transaction.network].id;
    // The empty call of a rejection is not an action.
    const actionCount = isRejection
        ? 0
        : (actionData?.rawActions.length ?? transaction.actionCount);

    const { transactionHash, blockTimestamp } = transaction;

    return (
        <>
            {/* The summary describes the onchain execution, which a pending Safe transaction does not have yet. */}
            {transactionHash != null && blockTimestamp != null && (
                <TransactionDetailSummary
                    chainId={chainId}
                    date={blockTimestamp * 1000}
                    executedBy={{ address: transaction.fromAddress }}
                    isLoadingActions={isLoading}
                    totalActions={actionCount ?? undefined}
                    transactionHash={transactionHash}
                />
            )}
            {isRejection ? (
                <CardEmptyState
                    className="border border-surface-secondary"
                    description={t(`${translationKey}.rejection.description`)}
                    heading={t(`${translationKey}.rejection.heading`)}
                    isStacked={false}
                    objectIllustration={{ object: 'SMART_CONTRACT' }}
                />
            ) : (
                <TransactionExecutionActions
                    // While their number is unknown, one placeholder stands for the loading actions.
                    actionCount={actionCount ?? 1}
                    actions={actions}
                    actionWarnings={actionWarnings}
                    chainId={chainId}
                    // A failed poll keeps the actions already read, so only a read that never succeeded is reported.
                    isError={actionData == null && isError && !isLoading}
                    isLoading={isLoading}
                    transactionId={transaction.id}
                />
            )}
        </>
    );
};
