import type { IWorkspaceAccountPageParams } from './workspaceAccountPageParams';

export interface IWorkspaceAccountProcessPageParams
    extends IWorkspaceAccountPageParams {
    /**
     * Slug of the process on the account, e.g. `multisig`.
     */
    slug: string;
}
