import type { IWorkspaceAccountPageParams } from './workspaceAccountPageParams';

export interface IWorkspaceAccountMemberPageParams
    extends IWorkspaceAccountPageParams {
    /**
     * Address of the member of the account. Not `address`, which names the account: a route cannot repeat a param.
     */
    memberAddress: string;
}
