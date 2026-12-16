import { type MutationOptions, useMutation } from '@tanstack/react-query';
import type { IWorkspace } from '../../domain';
import { workspaceService } from '../../workspaceService';
import type { IRemoveWorkspaceAliasParams } from '../../workspaceService.api';

export const useRemoveWorkspaceAlias = (
    options?: MutationOptions<IWorkspace, unknown, IRemoveWorkspaceAliasParams>,
) =>
    useMutation({
        mutationFn: (params) => workspaceService.removeWorkspaceAlias(params),
        ...options,
    });
