'use client';

import { useMemo } from 'react';
import {
    type IWorkspaceAccountRef,
    type IWorkspaceTrackResult,
    useTrackWorkspaceAccounts,
    WorkspaceTrackStatus,
    workspaceAccountsRequestLimit,
} from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';

/**
 * Shortest wait before asking again about a Safe the backend could not register yet, whatever its `retryAfter` says.
 */
export const trackWorkspaceSafesMinRetryMs = 60_000;

const retryableStatuses = new Set([
    WorkspaceTrackStatus.DEFERRED,
    WorkspaceTrackStatus.UNAVAILABLE,
]);

/**
 * When to ask again: at the soonest `retryAfter` of the Safes the backend could not register yet, or never when every
 * answer is final. An `unavailable` answer without a `retryAfter` waits for the next session or a change of the Safes.
 */
export const getTrackRetryInterval = (
    results?: IWorkspaceTrackResult[],
): number | false => {
    const waits = (results ?? [])
        .filter(
            (result) =>
                retryableStatuses.has(result.status) &&
                result.retryAfter != null,
        )
        .map((result) => (result.retryAfter as number) * 1000);

    return waits.length === 0
        ? false
        : Math.max(Math.min(...waits), trackWorkspaceSafesMinRetryMs);
};

const toTrackedSafes = (
    accounts: IWorkspaceAccount[],
): IWorkspaceAccountRef[] =>
    accounts
        .filter((account) => account.type === WorkspaceAccountType.SAFE)
        .sort((first, second) =>
            first.id.toLowerCase().localeCompare(second.id.toLowerCase()),
        )
        // The backend takes up to this many accounts per request; a workspace holding more Safes is not expected.
        .slice(0, workspaceAccountsRequestLimit)
        .map(({ network, address }) => ({ network, address }));

/**
 * Asks the backend to track the Safes of the open workspace, so their assets, transactions and to-dos are stored and
 * kept up to date. The backend registers a Safe it does not track yet and repairs one whose first sync never finished;
 * for a Safe already in sync the call costs next to nothing, which is why it runs on every workspace open.
 *
 * Once per session for a given set of Safes: the answer is cached for good and never refetched on focus, reconnect or
 * remount, while a Safe added to the workspace changes the set and asks again at once. A Safe the backend could not
 * register yet is asked about again after its `retryAfter`. A failed request is dropped: nothing renders from it, and
 * the next session asks again. That also covers a backend without the endpoint.
 */
export const useTrackWorkspaceSafes = (accounts: IWorkspaceAccount[]) => {
    const safes = useMemo(() => toTrackedSafes(accounts), [accounts]);

    useTrackWorkspaceAccounts(
        { body: { accounts: safes } },
        {
            enabled: safes.length > 0,
            staleTime: Number.POSITIVE_INFINITY,
            gcTime: Number.POSITIVE_INFINITY,
            retry: false,
            retryOnMount: false,
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            refetchInterval: (query) => getTrackRetryInterval(query.state.data),
        },
    );
};
