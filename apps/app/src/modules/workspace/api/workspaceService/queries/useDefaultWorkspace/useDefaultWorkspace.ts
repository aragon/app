import { useQuery } from '@tanstack/react-query';
import type { QueryOptions, SharedQueryOptions } from '@/shared/types';
import { workspaceOnboardingUtils } from '../../../../utils/workspaceOnboardingUtils';
import type { IWorkspace } from '../../domain';
import { workspaceService } from '../../workspaceService';
import type { IDefaultWorkspaceParams } from '../../workspaceService.api';
import { workspaceServiceKeys } from '../../workspaceServiceKeys';

/**
 * Options of the default workspace query.
 *
 * It is a query although reading may write: `ensureDefaultWorkspace` creates the workspace when the registry is empty.
 * The write is idempotent, and as a query it is shared by every reader and deduplicated across concurrent renders,
 * which a mutation fired from an effect is not. The lists read while the registry was empty are refreshed on creation.
 *
 * Getting started is marked owed in the query function, on creation only, and only for a reader that asks for it
 * (`marksOnboarding`): a cached result must not mark it again once Getting started is done. The flag is part of the
 * key, so a workspace created by another reader is never taken for one created here.
 */
export const defaultWorkspaceOptions = (
    params: IDefaultWorkspaceParams,
    options?: QueryOptions<IWorkspace>,
): SharedQueryOptions<IWorkspace> => ({
    queryKey: workspaceServiceKeys.defaultWorkspace(params),
    queryFn: async ({ client }) => {
        const { workspace, isCreated } =
            await workspaceService.ensureDefaultWorkspace();

        if (isCreated) {
            if (params.marksOnboarding === true) {
                workspaceOnboardingUtils.markOnboardingPending();
            }

            await client.invalidateQueries({
                queryKey: workspaceServiceKeys.workspaceList(),
            });
        }

        return workspace;
    },
    ...options,
});

/**
 * Reads the default workspace of this browser, the first one of the persistent registry, creating it first when the
 * registry is empty (see `workspaceService.ensureDefaultWorkspace`).
 */
export const useDefaultWorkspace = (
    params: IDefaultWorkspaceParams = {},
    options?: QueryOptions<IWorkspace>,
) => useQuery(defaultWorkspaceOptions(params, options));
