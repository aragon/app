'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import {
    type IWorkspaceAccountRef,
    type IWorkspaceTrackResult,
    useTrackWorkspaceAccounts,
    WorkspaceQueryServiceKey,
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

/**
 * Longest random delay added to a retry. A Safe deferred by the backend's hourly registration cap is told to come back
 * at the top of the hour, so without it every deferred page would ask at the same second and race for the new slots.
 */
export const trackWorkspaceSafesRetryJitterMs = 5 * 60_000;

const retryableStatuses = new Set([
    WorkspaceTrackStatus.DEFERRED,
    WorkspaceTrackStatus.UNAVAILABLE,
]);

/**
 * When to ask again: at the soonest `retryAfter` of the Safes the backend could not register yet, plus `jitterMs`, or
 * never when every answer is final. An `unavailable` answer without a `retryAfter` waits for the next session or a
 * change of the Safes.
 */
export const getTrackRetryInterval = (
    results?: IWorkspaceTrackResult[],
    jitterMs = 0,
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
        : Math.max(Math.min(...waits), trackWorkspaceSafesMinRetryMs) +
              jitterMs;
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
 *
 * A Safe registered by the call starts syncing, which the account lookup reports (`useWorkspaceSyncingSafes`); that
 * lookup may have been read before the registration, so it is read again.
 */
export const useTrackWorkspaceSafes = (accounts: IWorkspaceAccount[]) => {
    const queryClient = useQueryClient();
    const safes = useMemo(() => toTrackedSafes(accounts), [accounts]);
    // Drawn once: the interval is computed again on every update of the query, and a new value restarts its timer.
    const [retryJitterMs] = useState(
        () => Math.random() * trackWorkspaceSafesRetryJitterMs,
    );

    const { data } = useTrackWorkspaceAccounts(
        { body: { accounts: safes } },
        {
            enabled: safes.length > 0,
            staleTime: Number.POSITIVE_INFINITY,
            gcTime: Number.POSITIVE_INFINITY,
            retry: false,
            retryOnMount: false,
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            refetchInterval: (query) =>
                getTrackRetryInterval(query.state.data, retryJitterMs),
        },
    );

    // Keyed on which Safes were registered, so a later answer registering another Safe reads the lookup again too.
    const registeredKey = (data ?? [])
        .filter((result) => result.status === WorkspaceTrackStatus.REGISTERED)
        .map(({ network, address }) => `${network}:${address.toLowerCase()}`)
        .join(',');

    useEffect(() => {
        if (registeredKey === '') {
            return;
        }

        const queryKey = [WorkspaceQueryServiceKey.ACCOUNTS];
        // A first lookup still in flight would be reused by the invalidation and may have been read before the
        // registration, so it is cancelled first and a fresh one starts.
        void queryClient
            .cancelQueries({ queryKey })
            .then(() => queryClient.invalidateQueries({ queryKey }));
    }, [registeredKey, queryClient]);
};
