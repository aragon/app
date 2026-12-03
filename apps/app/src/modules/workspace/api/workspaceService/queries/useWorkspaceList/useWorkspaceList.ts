'use client';

import { useQuery } from '@tanstack/react-query';
import { useParams, useSearchParams } from 'next/navigation';
import type {
    IWorkspacePageParams,
    QueryOptions,
    SharedQueryOptions,
} from '@/shared/types';
import { workspaceParam } from '../../../../utils/workspaceUrlUtils';
import { workspaceUtils } from '../../../../utils/workspaceUtils';
import type { IWorkspace, WorkspaceRegistryScope } from '../../domain';
import { workspaceService } from '../../workspaceService';
import { workspaceServiceKeys } from '../../workspaceServiceKeys';

export const workspaceListOptions = (
    scope: WorkspaceRegistryScope,
    options?: QueryOptions<IWorkspace[]>,
): SharedQueryOptions<IWorkspace[]> => ({
    queryKey: workspaceServiceKeys.workspaceList(scope),
    queryFn: () => workspaceService.getWorkspaceList(scope),
    ...options,
});

/**
 * Lists the workspaces of the URL's registry: the demo ones when the URL names a demo workspace (the path of a
 * workspace page, else `ws`), the persistent ones elsewhere.
 *
 * Reads the URL rather than `useWorkspaceUrlParams`, which resolves the default workspace: lists are read outside the
 * workspace pages too, where nothing must create one.
 */
export const useWorkspaceList = (options?: QueryOptions<IWorkspace[]>) => {
    // Both are null outside the App Router, e.g. in tests that do not mock the route.
    const pathWorkspaceId =
        useParams<Partial<IWorkspacePageParams>>()?.workspaceId;
    const searchParams = useSearchParams();
    const workspaceId =
        pathWorkspaceId ?? searchParams?.get(workspaceParam) ?? undefined;
    const scope = workspaceUtils.getRegistryScope(workspaceId);

    return useQuery(workspaceListOptions(scope, options));
};
