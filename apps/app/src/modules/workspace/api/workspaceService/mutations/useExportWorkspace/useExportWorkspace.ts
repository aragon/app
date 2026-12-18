import { type MutationOptions, useMutation } from '@tanstack/react-query';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { workspaceService } from '../../workspaceService';
import type { IGetWorkspaceParams } from '../../workspaceService.api';

// Characters no file name may hold on some operating system, and control characters.
// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what is removed
const unsafeFileNameCharacters = /[\\/:*?"<>|\u0000-\u001f]+/g;

/**
 * Downloads a workspace as a JSON file named `aragon-workspace-{name}.json`. The mutation fails when the workspace
 * cannot be read.
 */
export const useExportWorkspace = (
    options?: MutationOptions<void, unknown, IGetWorkspaceParams>,
) =>
    useMutation({
        mutationFn: async (params) => {
            const [rawExport, { name }] = await Promise.all([
                workspaceService.exportWorkspace(params),
                workspaceService.getWorkspace(params),
            ]);
            const url = URL.createObjectURL(
                new Blob([rawExport], { type: 'application/json' }),
            );

            const link = document.createElement('a');
            link.href = url;
            link.download = `aragon-workspace-${name.replace(unsafeFileNameCharacters, '-').trim()}.json`;
            link.click();
            plausibleAnalyticsUtils.track('workspace_export');

            // Revoked later, as some browsers start the download after `click` returns.
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        },
        ...options,
    });
