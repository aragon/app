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
 * A Safe the backend tracks but has not finished its first sync of: it stores the Safe, while its transfers or its
 * history are still being read in.
 */
export const isSyncingSafe = (info: IWorkspaceAccountInfo): boolean =>
    info.type === WorkspaceAccountInfoType.SAFE &&
    info.tracked === true &&
    !info.indexed;

/**
 * Lists that poll while a Safe is being synced, read once more when its sync is done.
 */
const syncedListKeys = [
    WorkspaceQueryServiceKey.ASSET_LIST,
    WorkspaceQueryServiceKey.TRANSACTIONS,
];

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
 * Which accounts of a selection are Safes the backend is still syncing, so the lists showing them can say their rows
 * are on the way and read again until they arrive.
 *
 * Answered from the account lookup of the workspace (`tracked` and `indexed`), with the same request body as
 * `useWorkspaceAccountOptions`, so both read one cached request. While a Safe of the workspace is syncing the lookup
 * is read again too, which is how the answer turns once the sync is done. Outside a workspace, or for an account the
 * workspace does not hold, nothing is syncing: only the Safes of a workspace are registered for tracking.
 *
 * The lists poll on their own clock, so their last read may come before the sync was done: when a Safe of the
 * workspace turns from syncing to synced, they are read once more.
 */
export const useWorkspaceSyncingSafes = (
    accounts: IWorkspaceAccountRef[],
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
            refetchInterval: (query) =>
                query.state.data?.some(isSyncingSafe) ? syncInterval() : false,
        },
    );

    // Keys of the workspace Safes syncing at the last answer of the lookup.
    const syncingRef = useRef(new Set<string>());

    useEffect(() => {
        if (accountInfos == null) {
            return;
        }

        const wasSyncing = syncingRef.current;
        syncingRef.current = new Set(
            accountInfos.filter(isSyncingSafe).map(accountKey),
        );
        const hasFinished = accountInfos.some(
            (info) => wasSyncing.has(accountKey(info)) && !isSyncingSafe(info),
        );

        if (!hasFinished) {
            return;
        }

        // Every list on the page reads this hook and sees the same answer: without cancelRefetch they share one read.
        for (const key of syncedListKeys) {
            void queryClient.invalidateQueries(
                { queryKey: [key] },
                { cancelRefetch: false },
            );
        }
    }, [accountInfos, queryClient]);

    const syncingKeys = new Set(
        (accountInfos ?? []).filter(isSyncingSafe).map(accountKey),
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
