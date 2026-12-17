import { useQuery } from '@tanstack/react-query';
import type { QueryOptions, SharedQueryOptions } from '@/shared/types';
import type { IWorkspaceAccountValuation } from '../../domain';
import { workspaceQueryService } from '../../workspaceQueryService';
import type { IGetWorkspaceAccountValuationsParams } from '../../workspaceQueryService.api';
import { workspaceQueryServiceKeys } from '../../workspaceQueryServiceKeys';

/**
 * A value only has to show that an account is in use, so it is not read again for half an hour. The backend caches a
 * value for a day, so a read inside that day does not cost a provider call.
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
