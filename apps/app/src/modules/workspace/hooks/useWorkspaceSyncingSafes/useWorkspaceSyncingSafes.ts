'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useContext, useEffect, useMemo, useRef } from 'react';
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
 * How long a page reads again at `workspaceSyncRefetchMs` while a Safe is being synced, counted from when the page
 * first sees that Safe syncing: a Safe registered later (added from the page, or deferred by the backend's hourly cap)
 * gets a window of its own. A first sync takes minutes; a Safe still syncing past this window is late - the backend is
 * retrying or repairing it - so it is read again at the slower `workspaceSyncSlowRefetchMs` and its lists say it is
 * taking longer than usual.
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
     * Whether every syncing Safe of the selection is still syncing past `workspaceSyncPollWindowMs`, i.e. taking longer
     * than usual.
     */
    isDelayed: boolean;
    /**
     * Interval to read the selection's lists again at: `workspaceSyncRefetchMs` while a syncing Safe of the selection is
     * within its window, the slower `workspaceSyncSlowRefetchMs` once all are late, `false` once nothing is syncing.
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

    // When each workspace Safe syncing at the last answer of the lookup was first seen syncing, by `accountKey`.
    const syncingSinceRef = useRef(new Map<string, number>());

    // A Safe not recorded yet - its answer has just arrived - has just started syncing.
    const isPollWindowOpen = (keys: string[]) => {
        const now = Date.now();
        return keys.some(
            (key) =>
                now - (syncingSinceRef.current.get(key) ?? now) <
                workspaceSyncPollWindowMs,
        );
    };
    const syncInterval = (keys: string[]) =>
        isPollWindowOpen(keys)
            ? workspaceSyncRefetchMs
            : workspaceSyncSlowRefetchMs;

    const queryClient = useQueryClient();
    const { data: accountInfos } = useWorkspaceAccounts(
        { body: { accounts: accountRefs } },
        {
            enabled: hasSafes,
            // Per observer: a page of synced assets stops reading the lookup while a history backfill still runs.
            refetchInterval: (query) => {
                const keys = (query.state.data ?? [])
                    .filter((info) => isSyncingSafe(info, list))
                    .map(accountKey);
                return keys.length > 0 ? syncInterval(keys) : false;
            },
        },
    );

    useEffect(() => {
        if (accountInfos == null) {
            return;
        }

        const isSyncing = (info: IWorkspaceAccountInfo) =>
            isSyncingSafe(info, list);
        const wasSyncing = syncingSinceRef.current;
        const now = Date.now();
        syncingSinceRef.current = new Map(
            accountInfos
                .filter(isSyncing)
                .map(accountKey)
                .map((key) => [key, wasSyncing.get(key) ?? now]),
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
    const syncingAccountKeys = syncingAccounts.map(accountKey);

    return {
        syncingAccounts,
        isSyncing,
        isDelayed: isSyncing && !isPollWindowOpen(syncingAccountKeys),
        refetchInterval: isSyncing ? syncInterval(syncingAccountKeys) : false,
    };
};
