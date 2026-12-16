import type { IWorkspaceAccountPageParams } from './workspaceAccountPageParams';

export interface IWorkspaceCreateWizardPageParams
    extends IWorkspaceAccountPageParams {
    /**
     * Address of the plugin the wizard creates its proposal with.
     */
    pluginAddress: string;
}
