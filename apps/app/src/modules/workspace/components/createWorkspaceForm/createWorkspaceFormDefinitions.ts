import type { IInputFileAvatarValue } from '@aragon/gov-ui-kit';
import type { IResourcesInputResource } from '@/shared/components/forms/resourcesInput';

export interface ICreateWorkspaceFormMetadataData {
    /**
     * Name of the workspace.
     */
    name: string;
    /**
     * Avatar of the workspace.
     */
    avatar?: IInputFileAvatarValue;
    /**
     * Description of the workspace.
     */
    description: string;
    /**
     * Resources of the workspace.
     */
    resources: IResourcesInputResource[];
}
