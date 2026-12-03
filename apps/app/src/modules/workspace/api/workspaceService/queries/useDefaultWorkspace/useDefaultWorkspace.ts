import { useQuery } from '@tanstack/react-query';
import type { QueryOptions, SharedQueryOptions } from '@/shared/types';
import { workspaceOnboardingUtils } from '../../../../utils/workspaceOnboardingUtils';
import type { IWorkspace } from '../../domain';
import { workspaceService } from '../../workspaceService';
import { workspaceServiceKeys } from '../../workspaceServiceKeys';

/**
 * Options of the default workspace query.
 *
 * It is a query although reading may write: `ensureDefaultWorkspace` creates the workspace when the registry is empty.
 * The write is idempotent, and as a query it is shared by every reader and deduplicated across concurrent renders,
 * which a mutation fired from an effect is not. The lists read while the registry was empty are refreshed on creation.
 *
 * Getting started is marked owed in the query function, on creation only, whichever page created the workspace: a
 * cached result must not mark it again once Getting started is done. A visitor arriving by a shared link stays on the
 * shared page, as only the `/workspace` entry route reads the onboarding (ADR `workspaceRoutingV2.md`, Q9).
 */
export const defaultWorkspaceOptions = (
    options?: QueryOptions<IWorkspace>,
): SharedQueryOptions<IWorkspace> => ({
    queryKey: workspaceServiceKeys.defaultWorkspace(),
    queryFn: async ({ client }) => {
        const { workspace, isCreated } =
            await workspaceService.ensureDefaultWorkspace();

        if (isCreated) {
            workspaceOnboardingUtils.markOnboardingPending();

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
export const useDefaultWorkspace = (options?: QueryOptions<IWorkspace>) =>
    useQuery(defaultWorkspaceOptions(options));
