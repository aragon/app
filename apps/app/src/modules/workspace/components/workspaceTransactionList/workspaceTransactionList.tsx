'use client';

import {
    Accordion,
    AlertInline,
    DataListContainer,
    DataListPagination,
    DataListRoot,
    Toggle,
    ToggleGroup,
    TransactionDataListItem,
} from '@aragon/gov-ui-kit';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { TransactionSide } from '@/modules/finance/api/financeService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useFilterUrlParam } from '@/shared/hooks/useFilterUrlParam';
import { dataListUtils } from '@/shared/utils/dataListUtils';
import {
    type IGetWorkspaceTransactionsFilters,
    type IGetWorkspaceTransactionsParams,
    type IWorkspaceAccountRef,
    type IWorkspaceTransaction,
    useWorkspaceTransactions,
    WorkspaceQueryServiceKey,
    WorkspaceTransactionType,
} from '../../api/workspaceQueryService';
import type { IWorkspaceAccount } from '../../api/workspaceService';
import { useWorkspaceDaos } from '../../hooks/useWorkspaceDaos';
import { useWorkspaceSyncingSafes } from '../../hooks/useWorkspaceSyncingSafes';
import { workspaceCoverageUtils } from '../../utils/workspaceCoverageUtils';
import {
    workspaceSafeTransactionParam,
    workspaceTransactionUtils,
} from '../../utils/workspaceTransactionUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';
import { WorkspaceTransactionListItem } from './workspaceTransactionListItem';

enum WorkspaceTransactionListTypeFilter {
    ALL = 'all',
    EXECUTIONS = 'executions',
    RECEIVED = 'received',
    SENT = 'sent',
}

export const workspaceTransactionListTypeFilterParam = 'transactiontype';

const typeFilters = Object.values(WorkspaceTransactionListTypeFilter);

const typeFilterBody: Record<
    WorkspaceTransactionListTypeFilter,
    IGetWorkspaceTransactionsFilters
> = {
    [WorkspaceTransactionListTypeFilter.ALL]: {},
    [WorkspaceTransactionListTypeFilter.RECEIVED]: {
        side: TransactionSide.DEPOSIT,
    },
    [WorkspaceTransactionListTypeFilter.SENT]: {
        side: TransactionSide.WITHDRAW,
    },
    [WorkspaceTransactionListTypeFilter.EXECUTIONS]: {
        type: WorkspaceTransactionType.EXECUTION,
    },
};

/**
 * Parameters of the list's main query for the given type filter, "all" by default. Exposed so other components can
 * read the list's first page under the same query key, which adds no request of their own.
 */
export const buildWorkspaceTransactionListParams = (
    accounts: IWorkspaceAccountRef[],
    pageSize: number,
    filter = WorkspaceTransactionListTypeFilter.ALL,
): IGetWorkspaceTransactionsParams => ({
    body: {
        accounts,
        filters: typeFilterBody[filter],
        pagination: { pageSize },
    },
});

export interface IWorkspaceTransactionListProps {
    /**
     * Accounts to aggregate the transactions of.
     */
    accounts: IWorkspaceAccount[];
    /**
     * Number of transactions to read per page.
     */
    pageSize: number;
    /**
     * Keeps the list in its loading state while the accounts are still being resolved.
     */
    isPending?: boolean;
}

/**
 * Transactions of a set of workspace accounts, aggregated into a single list.
 *
 * It is the workspace counterpart of the finance `TransactionList`, which cannot be reused as it is: that one is
 * typed against the DAO endpoint's query parameters, whereas the workspace endpoint takes its account selection
 * and its filters in the request body.
 */
export const WorkspaceTransactionList: React.FC<
    IWorkspaceTransactionListProps
> = (props) => {
    const { accounts, pageSize, isPending } = props;

    const { t } = useTranslations();

    const accountRefs = accounts.map(({ network, address }) => ({
        network,
        address,
    }));
    const hasAccounts = accounts.length > 0;

    // A Safe being synced has no transfers yet: say they are on the way, and read the lists again until they arrive.
    const { isSyncing, isDelayed, refetchInterval } = useWorkspaceSyncingSafes(
        accountRefs,
        WorkspaceQueryServiceKey.TRANSACTIONS,
    );
    const queryOptions = { enabled: hasAccounts, refetchInterval };

    // One row is enough to know whether a type has anything to show, and the answer decides which toggles are
    // rendered, so a toggle never leads to an empty list.
    const availabilityParams = (
        filter: Exclude<
            WorkspaceTransactionListTypeFilter,
            WorkspaceTransactionListTypeFilter.ALL
        >,
    ): IGetWorkspaceTransactionsParams => ({
        body: {
            accounts: accountRefs,
            filters: typeFilterBody[filter],
            pagination: { pageSize: 1 },
        },
    });

    const receivedTransactions = useWorkspaceTransactions(
        availabilityParams(WorkspaceTransactionListTypeFilter.RECEIVED),
        queryOptions,
    );
    const sentTransactions = useWorkspaceTransactions(
        availabilityParams(WorkspaceTransactionListTypeFilter.SENT),
        queryOptions,
    );
    const executionTransactions = useWorkspaceTransactions(
        availabilityParams(WorkspaceTransactionListTypeFilter.EXECUTIONS),
        queryOptions,
    );

    const filterAvailability = {
        [WorkspaceTransactionListTypeFilter.RECEIVED]: {
            itemsCount:
                receivedTransactions.data?.pages[0].metadata.totalRecords,
            isError: receivedTransactions.isError,
            isPending: receivedTransactions.isPending,
        },
        [WorkspaceTransactionListTypeFilter.SENT]: {
            itemsCount: sentTransactions.data?.pages[0].metadata.totalRecords,
            isError: sentTransactions.isError,
            isPending: sentTransactions.isPending,
        },
        [WorkspaceTransactionListTypeFilter.EXECUTIONS]: {
            itemsCount:
                executionTransactions.data?.pages[0].metadata.totalRecords,
            isError: executionTransactions.isError,
            isPending: executionTransactions.isPending,
        },
    };

    const isFilterAvailabilityLoading = [
        receivedTransactions,
        sentTransactions,
        executionTransactions,
    ].some((query) => query.isPending);

    const visibleTypeFilters = dataListUtils.getVisibleFilters(
        typeFilters,
        filterAvailability,
        [WorkspaceTransactionListTypeFilter.ALL],
    );
    const availableTypes = visibleTypeFilters.filter(
        (filter) => filter !== WorkspaceTransactionListTypeFilter.ALL,
    );
    const showTypeFilters =
        !isFilterAvailabilityLoading && availableTypes.length > 1;

    const [activeTypeFilter, setActiveTypeFilter] = useFilterUrlParam({
        fallbackValue: WorkspaceTransactionListTypeFilter.ALL,
        name: workspaceTransactionListTypeFilterParam,
        validValues: visibleTypeFilters,
    });

    const { data, status, fetchStatus, isFetchingNextPage, fetchNextPage } =
        useWorkspaceTransactions(
            buildWorkspaceTransactionListParams(
                accountRefs,
                pageSize,
                activeTypeFilter as WorkspaceTransactionListTypeFilter,
            ),
            queryOptions,
        );
    const { daos, isPending: isDaosPending } = useWorkspaceDaos(accounts);

    const transactions = data?.pages.flatMap((page) => page.data);
    const accountsById = new Map(
        accounts.map((account) => [account.id, account]),
    );
    const metadata = data?.pages[0].metadata;

    // A transfer between two selected accounts is listed once per account under the same ID.
    const getItemId = (transaction: IWorkspaceTransaction) =>
        `${workspaceUtils.buildAccountId(transaction.account)}-${transaction.id}`;

    // A link to a Safe transaction (`workspaceTransactionUtils.getSafeTransactionUrl`) lands on its row expanded,
    // as long as the row is among the loaded ones, which the queued transactions are: they come first. The
    // reader's own choice then takes over, an empty one meaning they collapsed the row.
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

    // The list is incomplete as soon as one account of one loaded page could not be read at all. Saying so is what
    // stops a short list from reading as the complete history. A `partial` account — read, but not exhaustively —
    // is deliberately not warned about here: it is carried by the count alone, which `hasIncompleteCount` marks as
    // a lower bound on the aside card.
    const isPartial =
        data?.pages.some((page) =>
            workspaceCoverageUtils.hasUnreadableAccounts(page.coverage),
        ) ?? false;
    const isSingleAccount = accounts.length === 1;

    const partialMessage = isSingleAccount
        ? t('app.workspace.workspaceTransactionList.partialSingle')
        : t('app.workspace.workspaceTransactionList.partial');

    const syncingMessage = t(
        `app.workspace.workspaceTransactionList.syncing.${isDelayed ? 'delayedDescription' : 'description'}${isSingleAccount ? 'Single' : ''}`,
    );

    const emptyStateDescription = isSingleAccount
        ? t(
              'app.workspace.workspaceTransactionList.emptyState.descriptionSingle',
          )
        : t('app.workspace.workspaceTransactionList.emptyState.description');

    // A selection with no account keeps every query disabled, which would otherwise leave the list loading forever
    // instead of showing its empty state. The DAOs are waited for because a row without one renders as the
    // block-explorer link reserved for accounts that have no DAO (Safes), so an execution of a DAO still being read
    // would switch from that link to an accordion once its DAO resolves.
    const listState = () => {
        if (isPending || isDaosPending) {
            return 'initialLoading';
        }

        if (!hasAccounts) {
            return 'idle';
        }

        return dataListUtils.queryToDataListState({
            status,
            fetchStatus,
            isFetchingNextPage,
        });
    };

    return (
        <DataListRoot
            entityLabel={t('app.workspace.workspaceTransactionList.entity')}
            itemsCount={metadata?.totalRecords}
            onLoadMore={fetchNextPage}
            pageSize={pageSize}
            state={listState()}
        >
            {showTypeFilters && (
                <ToggleGroup
                    isMultiSelect={false}
                    onChange={(value) => {
                        if (typeof value === 'string') {
                            setActiveTypeFilter(value);
                        }
                    }}
                    value={activeTypeFilter}
                >
                    {visibleTypeFilters.map((filter) => (
                        <Toggle
                            key={filter}
                            label={t(
                                `app.workspace.workspaceTransactionList.typeFilter.${filter}`,
                            )}
                            value={filter}
                        />
                    ))}
                </ToggleGroup>
            )}
            {isSyncing && (
                <AlertInline message={syncingMessage} variant="info" />
            )}
            {isPartial && (
                <AlertInline message={partialMessage} variant="warning" />
            )}
            {/* The accordion container wraps the data list container rather than sitting inside it: the data list
                container counts its direct children to paginate, and the items reach their accordion through context. */}
            <Accordion.Container
                isMulti={false}
                onValueChange={(itemId) => setSelectedItemId(itemId ?? '')}
                value={expandedItemId}
            >
                <DataListContainer
                    emptyState={{
                        heading: t(
                            'app.workspace.workspaceTransactionList.emptyState.heading',
                        ),
                        description: emptyStateDescription,
                    }}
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
                        const dao = daos[accountId];
                        const itemId = getItemId(transaction);

                        return (
                            <WorkspaceTransactionListItem
                                account={accountsById.get(accountId)}
                                dao={dao}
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
            <DataListPagination />
        </DataListRoot>
    );
};
