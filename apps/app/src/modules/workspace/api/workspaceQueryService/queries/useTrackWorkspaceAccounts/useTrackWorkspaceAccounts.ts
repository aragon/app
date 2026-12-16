import { useQuery } from '@tanstack/react-query';
import type { QueryOptions, SharedQueryOptions } from '@/shared/types';
import type { IWorkspaceTrackResult } from '../../domain';
import { workspaceQueryService } from '../../workspaceQueryService';
import type { ITrackWorkspaceAccountsParams } from '../../workspaceQueryService.api';
import { workspaceQueryServiceKeys } from '../../workspaceQueryServiceKeys';

export const trackWorkspaceAccountsOptions = (
    params: ITrackWorkspaceAccountsParams,
    options?: QueryOptions<IWorkspaceTrackResult[]>,
): SharedQueryOptions<IWorkspaceTrackResult[]> => ({
    queryKey: workspaceQueryServiceKeys.trackAccounts(params),
    queryFn: () => workspaceQueryService.trackAccounts(params),
    ...options,
});

/**
 * Asks the backend to track the given accounts. A query rather than a mutation: the call is an idempotent "make sure
 * these are tracked", so caching it per account set is what keeps it from being repeated (see
 * `useTrackWorkspaceSafes`, which sets the caching and re-asking policy).
 */
export const useTrackWorkspaceAccounts = (
    params: ITrackWorkspaceAccountsParams,
    options?: QueryOptions<IWorkspaceTrackResult[]>,
) => useQuery(trackWorkspaceAccountsOptions(params, options));
