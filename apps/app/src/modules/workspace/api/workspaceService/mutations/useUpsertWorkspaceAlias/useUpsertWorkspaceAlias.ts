import { type MutationOptions, useMutation } from '@tanstack/react-query';
import type { IWorkspace } from '../../domain';
import { workspaceService } from '../../workspaceService';
import type { IUpsertWorkspaceAliasParams } from '../../workspaceService.api';

export const useUpsertWorkspaceAlias = (
    options?: MutationOptions<IWorkspace, unknown, IUpsertWorkspaceAliasParams>,
) =>
    useMutation({
        mutationFn: (params) => workspaceService.upsertWorkspaceAlias(params),
        ...options,
    });
