import type { IWorkspaceAccountPageParams } from './workspaceAccountPageParams';

export interface IWorkspaceAccountPolicyPageParams
    extends IWorkspaceAccountPageParams {
    /**
     * Address of the policy.
     */
    id: string;
}
