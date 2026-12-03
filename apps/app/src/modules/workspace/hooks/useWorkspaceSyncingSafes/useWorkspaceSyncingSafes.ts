'use client';

import { useContext, useMemo, useState } from 'react';
import {
    type IWorkspaceAccountInfo,
    type IWorkspaceAccountRef,
    useWorkspaceAccounts,
    WorkspaceAccountInfoType,
} from '../../api/workspaceQueryService';
import { useWorkspace, WorkspaceAccountType } from '../../api/workspaceService';
import { CurrentWorkspaceIdContext } from '../useCurrentWorkspaceId';

/**
 * How often the lists of a Safe that is being synced are read again, so its rows show up without a reload.
 */
export const workspaceSyncRefetchMs = 30_000;

/**
 * How long a page keeps reading again while a Safe is being synced. A first sync takes minutes; a Safe still syncing
 * past this window is left to the lists' normal refetch rather than polled for as long as the page stays open.
 */
export const workspaceSyncPollWindowMs = 15 * 60_000;

/**
 * A Safe the backend tracks but has not finished its first sync of: it stores the Safe, while its transfers or its
 * history are still being read in.
 */
export const isSyncingSafe = (info: IWorkspaceAccountInfo): boolean =>
    info.type === WorkspaceAccountInfoType.SAFE &&
    info.tracked === true &&
    !info.indexed;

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
     * Interval to read the selection's lists again at, `false` once nothing is syncing or the poll window is over.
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

    const { data: accountInfos } = useWorkspaceAccounts(
        { body: { accounts: accountRefs } },
        {
            enabled: hasSafes,
            refetchInterval: (query) =>
                query.state.data?.some(isSyncingSafe) && isPollWindowOpen()
                    ? workspaceSyncRefetchMs
                    : false,
        },
    );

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
        refetchInterval:
            isSyncing && isPollWindowOpen() ? workspaceSyncRefetchMs : false,
    };
};
