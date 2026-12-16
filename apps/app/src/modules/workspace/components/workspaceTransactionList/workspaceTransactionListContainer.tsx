'use client';

import {
    Accordion,
    AlertInline,
    DataListContainer,
    type IDataListContainerState,
    TransactionDataListItem,
} from '@aragon/gov-ui-kit';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import type { IDao } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import type { IWorkspaceTransaction } from '../../api/workspaceQueryService';
import type { IWorkspaceAccount } from '../../api/workspaceService';
import {
    workspaceSafeTransactionParam,
    workspaceTransactionUtils,
} from '../../utils/workspaceTransactionUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';
import { WorkspaceTransactionListItem } from './workspaceTransactionListItem';

export interface IWorkspaceTransactionListContainerProps {
    /**
     * Transactions to render, in the order they are listed.
     */
    transactions?: IWorkspaceTransaction[];
    /**
     * Accounts the transactions belong to, which name the transactions of a Safe and decide how an execution is
     * decoded.
     */
    accounts: IWorkspaceAccount[];
    /**
     * DAOs of the DAO accounts keyed by account ID, which decode their executions. An execution of a DAO account
     * without one is rendered as a block-explorer row.
     */
    daos?: Record<string, IDao>;
    /**
     * State displayed when there is no transaction.
     */
    emptyState: IDataListContainerState;
    /**
     * Whether an account could not be read at all (`workspaceCoverageUtils.hasUnreadableAccounts`), which a warning
     * above the rows then says, so that a short list does not read as the complete one.
     */
    isIncomplete?: boolean;
}

/**
 * Rows of a workspace transaction list: each transaction as an accordion item (`WorkspaceTransactionListItem`) in a
 * single-expansion accordion, inside the data list container. Shared by the lists that render workspace transactions,
 * so a transaction reads, expands and is signed the same wherever it is listed. Must be rendered inside a
 * `<DataListRoot />`, which owns the loading state and the pagination.
 *
 * A link to a Safe transaction (`workspaceTransactionUtils.getSafeTransactionUrl`) lands on its row expanded, as long
 * as the row is among the given ones. The reader's own choice then takes over, an empty one meaning they collapsed
 * the row.
 */
export const WorkspaceTransactionListContainer: React.FC<
    IWorkspaceTransactionListContainerProps
> = (props) => {
    const { transactions, accounts, daos, emptyState, isIncomplete } = props;

    const { t } = useTranslations();

    const incompleteMessage =
        accounts.length === 1
            ? t('app.workspace.workspaceTransactionList.partialSingle')
            : t('app.workspace.workspaceTransactionList.partial');

    const accountsById = new Map(
        accounts.map((account) => [account.id, account]),
    );

    // A transfer between two selected accounts is listed once per account under the same ID.
    const getItemId = (transaction: IWorkspaceTransaction) =>
        `${workspaceUtils.buildAccountId(transaction.account)}-${transaction.id}`;

    const linkedSafeTxHash = useSearchParams()
        .get(workspaceSafeTransactionParam)
        ?.toLowerCase();
    const linkedTransaction =
        linkedSafeTxHash == null
            ? undefined
            : transactions?.find(
                  (transaction) =>
                      workspaceTransactionUtils.isExecution(transaction) &&
                      transaction.safeTxHash?.toLowerCase() ===
                          linkedSafeTxHash,
              );
    const [selectedItemId, setSelectedItemId] = useState<string>();
    const expandedItemId =
        selectedItemId ??
        (linkedTransaction == null ? '' : getItemId(linkedTransaction));

    return (
        <>
            {isIncomplete === true && (
                <AlertInline message={incompleteMessage} variant="warning" />
            )}
            {/* The accordion container wraps the data list container rather than sitting inside it: the data list
                container counts its direct children to paginate, and the items reach their accordion through context. */}
            <Accordion.Container
                isMulti={false}
                onValueChange={(itemId) => setSelectedItemId(itemId ?? '')}
                value={expandedItemId}
            >
                <DataListContainer
                    emptyState={emptyState}
                    errorState={{
                        heading: t(
                            'app.workspace.workspaceTransactionList.errorState.heading',
                        ),
                        description: t(
                            'app.workspace.workspaceTransactionList.errorState.description',
                        ),
                    }}
                    SkeletonElement={TransactionDataListItem.Skeleton}
                >
                    {transactions?.map((transaction, index) => {
                        const accountId = workspaceUtils.buildAccountId(
                            transaction.account,
                        );
                        const itemId = getItemId(transaction);

                        return (
                            <WorkspaceTransactionListItem
                                account={accountsById.get(accountId)}
                                dao={daos?.[accountId]}
                                index={index}
                                key={itemId}
                                nonceRivalsState={workspaceTransactionUtils.getNonceRivalsState(
                                    transaction,
                                    transactions,
                                )}
                                transaction={transaction}
                                value={itemId}
                            />
                        );
                    })}
                </DataListContainer>
            </Accordion.Container>
        </>
    );
};
