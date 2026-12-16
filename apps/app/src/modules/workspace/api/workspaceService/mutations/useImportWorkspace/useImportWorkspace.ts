import { type MutationOptions, useMutation } from '@tanstack/react-query';
import type { IWorkspace } from '../../domain';
import { workspaceService } from '../../workspaceService';

/**
 * Imports a workspace from an export file. A file over the size limit is refused before it is read.
 */
export const useImportWorkspace = (
    options?: MutationOptions<IWorkspace, unknown, File>,
) =>
    useMutation({
        mutationFn: async (file) =>
            workspaceService.importWorkspace(
                await workspaceService.readImportFile(file),
            ),
        ...options,
    });
