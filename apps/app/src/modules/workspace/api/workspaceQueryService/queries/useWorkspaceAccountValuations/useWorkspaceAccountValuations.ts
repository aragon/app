import { useQuery } from '@tanstack/react-query';
import type { QueryOptions, SharedQueryOptions } from '@/shared/types';
import type { IWorkspaceAccountValuation } from '../../domain';
import { workspaceQueryService } from '../../workspaceQueryService';
import type { IGetWorkspaceAccountValuationsParams } from '../../workspaceQueryService.api';
import { workspaceQueryServiceKeys } from '../../workspaceQueryServiceKeys';

/**
 * Every address the backend has not valued for half an hour costs a paid provider call, and a value only has to show
 * that an account is in use, so it is kept as long as the backend caches it.
 */
export const workspaceAccountValuationsStaleTime = 30 * 60 * 1000;

export const workspaceAccountValuationsOptions = (
    params: IGetWorkspaceAccountValuationsParams,
    options?: QueryOptions<IWorkspaceAccountValuation[]>,
): SharedQueryOptions<IWorkspaceAccountValuation[]> => ({
    queryKey: workspaceQueryServiceKeys.accountValuations(params),
    queryFn: () => workspaceQueryService.getAccountValuations(params),
    staleTime: workspaceAccountValuationsStaleTime,
    // A value is best-effort and a retry can spend another provider call: a failure just shows no value.
    retry: false,
    ...options,
});

export const useWorkspaceAccountValuations = (
    params: IGetWorkspaceAccountValuationsParams,
    options?: QueryOptions<IWorkspaceAccountValuation[]>,
) => useQuery(workspaceAccountValuationsOptions(params, options));
