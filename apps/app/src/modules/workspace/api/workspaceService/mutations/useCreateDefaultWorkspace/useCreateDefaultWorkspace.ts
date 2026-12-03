import { type MutationOptions, useMutation } from '@tanstack/react-query';
import type { IWorkspace } from '../../domain';
import { workspaceService } from '../../workspaceService';
import type { ICreateDefaultWorkspaceParams } from '../../workspaceService.api';

export const useCreateDefaultWorkspace = (
    options?: MutationOptions<
        IWorkspace,
        unknown,
        ICreateDefaultWorkspaceParams
    >,
) =>
    useMutation({
        mutationFn: (params) => workspaceService.createDefaultWorkspace(params),
        ...options,
    });
