import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import type { IWorkspace } from '../../api/workspaceService';
import type { ICreateWorkspaceFormData } from '../../components/createWorkspaceForm';

class WorkspaceFormUtils {
    /**
     * Builds the values of the workspace details form from a stored workspace.
     * @param workspace - Workspace as stored on the registry.
     * @returns The form values the workspace details are edited from.
     */
    buildFormValues = (
        workspace: IWorkspace,
    ): Pick<
        ICreateWorkspaceFormData,
        'name' | 'description' | 'avatar' | 'resources'
    > => {
        const { name, description, avatar, links } = workspace;

        return {
            name,
            description,
            // A URL with no file, so the dialog keeps it instead of pinning it again.
            avatar:
                avatar != null
                    ? { url: ipfsUtils.cidToSrc(avatar) }
                    : undefined,
            resources: links.map((link) => ({
                name: link.name,
                url: link.url,
            })),
        };
    };
}

export const workspaceFormUtils = new WorkspaceFormUtils();
