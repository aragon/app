import { useQuery } from '@tanstack/react-query';
import type { QueryOptions, SharedQueryOptions } from '@/shared/types';
import { workspaceOnboardingUtils } from '../../../../utils/workspaceOnboardingUtils';
import { workspaceService } from '../../workspaceService';
import { workspaceServiceKeys } from '../../workspaceServiceKeys';

/**
 * Options of the default workspace ID query.
 *
 * Only the ID is cached: it never changes once the workspace exists, while the workspace itself is read through
 * `useWorkspace`, the query its mutations keep fresh. Caching the workspace here too would leave a copy no mutation
 * invalidates.
 *
 * It is a query although reading may write: `ensureDefaultWorkspace` creates the workspace when the registry is empty.
 * The write is idempotent, and as a query it is shared by every reader and deduplicated across concurrent renders,
 * which a mutation fired from an effect is not. The lists read while the registry was empty are refreshed on creation.
 *
 * Getting started is marked owed in the query function, on creation only, whichever page created the workspace: a
 * cached result must not mark it again once Getting started is done. A visitor arriving by a shared link stays on the
 * shared page, as only the `/workspace` entry route reads the onboarding (ADR `workspaceRoutingV2.md`, Q9).
 */
export const defaultWorkspaceIdOptions = (
    options?: QueryOptions<string>,
): SharedQueryOptions<string> => ({
    queryKey: workspaceServiceKeys.defaultWorkspaceId(),
    queryFn: async ({ client }) => {
        const { workspace, isCreated } =
            await workspaceService.ensureDefaultWorkspace();

        if (isCreated) {
            workspaceOnboardingUtils.markOnboardingPending();

            await client.invalidateQueries({
                queryKey: workspaceServiceKeys.workspaceList(),
            });
        }

        return workspace.id;
    },
    ...options,
});

/**
 * Reads the ID of the default workspace of this browser, the first one of the persistent registry, creating the
 * workspace first when the registry is empty (see `workspaceService.ensureDefaultWorkspace`).
 */
export const useDefaultWorkspaceId = (options?: QueryOptions<string>) =>
    useQuery(defaultWorkspaceIdOptions(options));
