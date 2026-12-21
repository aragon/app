import { type MutationOptions, useMutation } from '@tanstack/react-query';
import { workspaceService } from '../../workspaceService';
import type { IDeleteWorkspaceParams } from '../../workspaceService.api';

export const useDeleteWorkspace = (
    options?: MutationOptions<void, unknown, IDeleteWorkspaceParams>,
) =>
    useMutation({
        mutationFn: (params) => workspaceService.deleteWorkspace(params),
        ...options,
    });
