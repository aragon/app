import { type MutationOptions, useMutation } from '@tanstack/react-query';
import type { IWorkspace } from '../../domain';
import { workspaceService } from '../../workspaceService';
import type { IAddWorkspaceAccountsParams } from '../../workspaceService.api';

export const useAddWorkspaceAccounts = (
    options?: MutationOptions<IWorkspace, unknown, IAddWorkspaceAccountsParams>,
) =>
    useMutation({
        mutationFn: (params) => workspaceService.addWorkspaceAccounts(params),
        ...options,
    });
