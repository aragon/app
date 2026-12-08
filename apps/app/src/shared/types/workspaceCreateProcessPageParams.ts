import type { IWorkspaceAccountPageParams } from './workspaceAccountPageParams';

export interface IWorkspaceCreateProcessPageParams
    extends IWorkspaceAccountPageParams {
    /**
     * Address of the plugin to create the proposal adding the process with.
     */
    pluginAddress: string;
}
