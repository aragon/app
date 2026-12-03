'use client';

import { DataListRoot, type IDataListContainerState } from '@aragon/gov-ui-kit';
import { useEffect } from 'react';
import { useTranslations } from '@/shared/components/translationsProvider';
import { dataListUtils } from '@/shared/utils/dataListUtils';
import {
    type IGetWorkspaceTransactionsParams,
    useWorkspaceTransactions,
    WorkspaceTransactionType,
} from '../../api/workspaceQueryService';
import type { IWorkspaceAccount } from '../../api/workspaceService';
import { workspaceCoverageUtils } from '../../utils/workspaceCoverageUtils';
import { workspaceTransactionUtils } from '../../utils/workspaceTransactionUtils';
import { WorkspaceTransactionListContainer } from '../workspaceTransactionList';

/**
 * Number of executions read per request. The queue is read in full, page after page, so this only sizes the requests.
 */
const queueRequestPageSize = 20;

export interface IWorkspaceQueuedTransactionListProps {
    /**
     * Accounts to list the queued transactions of.
     */
    accounts: IWorkspaceAccount[];
    /**
     * Number of queued transactions displayed. The list has no pagination: it previews the queue, which the
     * transactions page lists in full.
     */
    pageSize: number;
    /**
     * State displayed when nothing is queued.
     */
    emptyState: IDataListContainerState;
    /**
     * Keeps the list in its loading state while the accounts are still being resolved.
     */
    isPending?: boolean;
    /**
     * Callback called with the number of queued transactions, undefined while it is not known. When the queue could
     * not be read in full, it is the number of queued transactions read.
     */
    onItemsCountChange?: (itemsCount?: number) => void;
}

/**
 * Safe transactions of a set of workspace accounts that are queued but not executed yet, rendered with the rows of the
 * workspace transactions page, so they can be confirmed, executed or rejected here.
 *
 * They are read from the same endpoint as the transactions page, which has no status filter but returns the queued
 * transactions before the executed ones: the executions are read until the first executed one, and only the queued
 * ones are kept.
 */
export const WorkspaceQueuedTransactionList: React.FC<
    IWorkspaceQueuedTransactionListProps
> = (props) => {
    const { accounts, pageSize, emptyState, isPending, onItemsCountChange } =
        props;

    const { t } = useTranslations();

    const hasAccounts = accounts.length > 0;

    const params: IGetWorkspaceTransactionsParams = {
        body: {
            accounts: accounts.map(({ network, address }) => ({
                network,
                address,
            })),
            filters: { type: WorkspaceTransactionType.EXECUTION },
            pagination: { pageSize: queueRequestPageSize },
        },
    };

    const {
        data,
        status,
        fetchStatus,
        hasNextPage,
        isError,
        isFetching,
        isFetchingNextPage,
        fetchNextPage,
    } = useWorkspaceTransactions(params, { enabled: hasAccounts });

    const executions = data?.pages.flatMap((page) => page.data) ?? [];
    const queuedTransactions = executions.filter(
        workspaceTransactionUtils.isPendingExecution,
    );

    // While the last execution read is still queued, the next page can hold more of the queue.
    const lastExecution = executions.at(-1);
    const isQueueTruncated =
        hasNextPage &&
        lastExecution != null &&
        workspaceTransactionUtils.isPendingExecution(lastExecution);

    // A failed page is not read again here, or the request would repeat with no pause for as long as it fails. The
    // next successful refetch clears the error and the queue goes on loading. Any running fetch is awaited, as
    // fetchNextPage would cancel a refetch in progress.
    useEffect(() => {
        if (isQueueTruncated && !isFetching && !isError) {
            void fetchNextPage();
        }
    }, [isQueueTruncated, isFetching, isError, fetchNextPage]);

    // A failed request keeps the pages already read: they stay listed, with a warning that the queue may be
    // incomplete, and their queued transactions are reported as the count.
    const hasFailedWithData = isError && data != null;

    const itemsCount =
        data == null || (isQueueTruncated && !hasFailedWithData)
            ? undefined
            : queuedTransactions.length;

    useEffect(() => {
        onItemsCountChange?.(itemsCount);
    }, [itemsCount, onItemsCountChange]);

    const isIncomplete =
        hasFailedWithData ||
        (data?.pages.some((page) =>
            workspaceCoverageUtils.hasUnreadableAccounts(page.coverage),
        ) ??
            false);

    // A selection with no account keeps the query disabled, which would otherwise leave the list loading forever
    // instead of showing its empty state.
    const listState = () => {
        if (isPending) {
            return 'initialLoading';
        }

        if (!hasAccounts) {
            return 'idle';
        }

        return dataListUtils.queryToDataListState({
            status: hasFailedWithData ? 'success' : status,
            fetchStatus,
            isFetchingNextPage,
        });
    };

    return (
        <DataListRoot
            entityLabel={t('app.workspace.workspaceTransactionList.entity')}
            itemsCount={queuedTransactions.length}
            pageSize={pageSize}
            state={listState()}
        >
            <WorkspaceTransactionListContainer
                accounts={accounts}
                emptyState={emptyState}
                isIncomplete={isIncomplete}
                transactions={queuedTransactions}
            />
        </DataListRoot>
    );
};
