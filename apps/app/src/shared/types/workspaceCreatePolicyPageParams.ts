import type { IWorkspaceAccountPageParams } from './workspaceAccountPageParams';

export interface IWorkspaceCreatePolicyPageParams
    extends IWorkspaceAccountPageParams {
    /**
     * Address of the plugin to create the proposal adding the policy with.
     */
    pluginAddress: string;
}
