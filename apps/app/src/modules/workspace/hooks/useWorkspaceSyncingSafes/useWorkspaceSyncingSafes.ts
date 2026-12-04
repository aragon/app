'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
    type IWorkspaceAccountInfo,
    type IWorkspaceAccountRef,
    useWorkspaceAccounts,
    WorkspaceAccountInfoType,
    WorkspaceQueryServiceKey,
} from '../../api/workspaceQueryService';
import { useWorkspace, WorkspaceAccountType } from '../../api/workspaceService';
import { CurrentWorkspaceIdContext } from '../useCurrentWorkspaceId';

/**
 * How often the lists of a Safe that is being synced are read again, so its rows show up without a reload.
 */
export const workspaceSyncRefetchMs = 30_000;

/**
 * How long a page reads again at `workspaceSyncRefetchMs` while a Safe is being synced. A first sync takes minutes; a
 * Safe still syncing past this window is late - the backend is retrying or repairing it - so it is read again at the
 * slower `workspaceSyncSlowRefetchMs` and its lists say it is taking longer than usual.
 */
export const workspaceSyncPollWindowMs = 15 * 60_000;

/**
 * How often the lists of a Safe still syncing past `workspaceSyncPollWindowMs` are read again, so a backend retry or
 * repair shows up without a reload, at a fraction of the cost of the first window.
 */
export const workspaceSyncSlowRefetchMs = 5 * 60_000;

/**
 * Lists that show a Safe's synced rows, each read again when the Safe's sync of its rows is done.
 */
export type WorkspaceSyncedList =
    | WorkspaceQueryServiceKey.ASSET_LIST
    | WorkspaceQueryServiceKey.TRANSACTIONS;

/**
 * Whether the backend holds every row of a list for an account. The assets are complete once the transfers are
 * synced; the transactions also wait for the history backfill, which a stalled Safe API can hold up for long after.
 */
const isListSynced: Record<
    WorkspaceSyncedList,
    (info: IWorkspaceAccountInfo) => boolean
> = {
    [WorkspaceQueryServiceKey.ASSET_LIST]: (info) =>
        info.transfersIndexed === true,
    [WorkspaceQueryServiceKey.TRANSACTIONS]: (info) => info.indexed,
};

/**
 * A Safe the backend tracks but has not synced the rows of the given list for yet.
 */
export const isSyncingSafe = (
    info: IWorkspaceAccountInfo,
    list: WorkspaceSyncedList,
): boolean =>
    info.type === WorkspaceAccountInfoType.SAFE &&
    info.tracked === true &&
    !isListSynced[list](info);

const accountKey = ({ network, address }: IWorkspaceAccountRef) =>
    `${network}:${address.toLowerCase()}`;

export interface IUseWorkspaceSyncingSafesResult {
    /**
     * Accounts of the given selection that are Safes being synced.
     */
    syncingAccounts: IWorkspaceAccountRef[];
    /**
     * Whether any account of the selection is a Safe being synced.
     */
    isSyncing: boolean;
    /**
     * Whether the selection's Safes are still syncing past `workspaceSyncPollWindowMs`, i.e. taking longer than usual.
     */
    isDelayed: boolean;
    /**
     * Interval to read the selection's lists again at: `workspaceSyncRefetchMs` while syncing, the slower
     * `workspaceSyncSlowRefetchMs` once late, `false` once nothing is syncing.
     */
    refetchInterval: number | false;
}

/**
 * Which accounts of a selection are Safes the backend is still syncing the rows of a list for, so the list can say
 * its rows are on the way and read again until they arrive.
 *
 * Answered from the account lookup of the workspace (`tracked`, and `transfersIndexed` or `indexed` per list, see
 * `isListSynced`), with the same request body as
 * `useWorkspaceAccountOptions`, so both read one cached request. While a Safe of the workspace is syncing the lookup
 * is read again too, which is how the answer turns once the sync is done. Outside a workspace, or for an account the
 * workspace does not hold, nothing is syncing: only the Safes of a workspace are registered for tracking.
 *
 * The list polls on its own clock, so its last read may come before the sync was done: when a Safe of the
 * workspace turns from syncing to synced, the list is read once more.
 */
export const useWorkspaceSyncingSafes = (
    accounts: IWorkspaceAccountRef[],
    list: WorkspaceSyncedList,
): IUseWorkspaceSyncingSafesResult => {
    const workspaceId = useContext(CurrentWorkspaceIdContext);
    const [mountedAt] = useState(() => Date.now());

    const { data: workspace } = useWorkspace(
        { urlParams: { id: workspaceId ?? '' } },
        { enabled: workspaceId != null },
    );
    const workspaceAccounts = workspace?.accounts;
    const accountRefs = useMemo(
        () =>
            (workspaceAccounts ?? []).map(({ network, address }) => ({
                network,
                address,
            })),
        [workspaceAccounts],
    );
    const hasSafes =
        workspaceAccounts?.some(
            (account) => account.type === WorkspaceAccountType.SAFE,
        ) ?? false;

    const isPollWindowOpen = () =>
        Date.now() - mountedAt < workspaceSyncPollWindowMs;
    const syncInterval = () =>
        isPollWindowOpen()
            ? workspaceSyncRefetchMs
            : workspaceSyncSlowRefetchMs;

    const queryClient = useQueryClient();
    const { data: accountInfos } = useWorkspaceAccounts(
        { body: { accounts: accountRefs } },
        {
            enabled: hasSafes,
            // Per observer: a page of synced assets stops reading the lookup while a history backfill still runs.
            refetchInterval: (query) =>
                query.state.data?.some((info) => isSyncingSafe(info, list))
                    ? syncInterval()
                    : false,
        },
    );

    // Keys of the workspace Safes syncing at the last answer of the lookup.
    const syncingRef = useRef(new Set<string>());

    useEffect(() => {
        if (accountInfos == null) {
            return;
        }

        const isSyncing = (info: IWorkspaceAccountInfo) =>
            isSyncingSafe(info, list);
        const wasSyncing = syncingRef.current;
        syncingRef.current = new Set(
            accountInfos.filter(isSyncing).map(accountKey),
        );
        const hasFinished = accountInfos.some(
            (info) => wasSyncing.has(accountKey(info)) && !isSyncing(info),
        );

        if (!hasFinished) {
            return;
        }

        // Every reader of the list on the page sees the same answer: without cancelRefetch they share one read.
        void queryClient.invalidateQueries(
            { queryKey: [list] },
            { cancelRefetch: false },
        );
    }, [accountInfos, list, queryClient]);

    const syncingKeys = new Set(
        (accountInfos ?? [])
            .filter((info) => isSyncingSafe(info, list))
            .map(accountKey),
    );
    const syncingAccounts = accounts.filter((account) =>
        syncingKeys.has(accountKey(account)),
    );
    const isSyncing = syncingAccounts.length > 0;

    return {
        syncingAccounts,
        isSyncing,
        isDelayed: isSyncing && !isPollWindowOpen(),
        refetchInterval: isSyncing ? syncInterval() : false,
    };
};
