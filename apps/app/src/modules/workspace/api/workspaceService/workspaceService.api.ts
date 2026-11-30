import type {
    IRequestBodyParams,
    IRequestUrlBodyParams,
    IRequestUrlParams,
} from '@/shared/api/httpService';
import type { IWorkspace, IWorkspaceAccount } from './domain';

export interface IGetWorkspaceUrlParams {
    /**
     * ID of the workspace to be fetched.
     */
    id: string;
}

export interface IGetWorkspaceParams
    extends IRequestUrlParams<IGetWorkspaceUrlParams> {}

/**
 * Body of the create-workspace request. The ID is assigned by the registry, so it is not part of the request.
 */
export interface ICreateWorkspaceBody extends Omit<IWorkspace, 'id'> {}

export interface ICreateWorkspaceParams
    extends IRequestBodyParams<ICreateWorkspaceBody> {}

/**
 * Body of the add-workspace-account request.
 */
export interface IAddWorkspaceAccountBody {
    /**
     * Account to append to the workspace.
     */
    account: IWorkspaceAccount;
}

export interface IAddWorkspaceAccountParams
    extends IRequestUrlBodyParams<
        IGetWorkspaceUrlParams,
        IAddWorkspaceAccountBody
    > {}

/**
 * Body of the add-workspace-accounts request.
 */
export interface IAddWorkspaceAccountsBody {
    /**
     * Accounts to append to the workspace, in order. An empty list leaves the workspace unchanged.
     */
    accounts: IWorkspaceAccount[];
}

export interface IAddWorkspaceAccountsParams
    extends IRequestUrlBodyParams<
        IGetWorkspaceUrlParams,
        IAddWorkspaceAccountsBody
    > {}

/**
 * Outcome of `workspaceService.ensureDefaultWorkspace`.
 */
export interface IEnsureDefaultWorkspaceResult {
    /**
     * The default workspace: the first one of the persistent registry.
     */
    workspace: IWorkspace;
    /**
     * Whether the registry was empty, so the workspace was created by this call.
     */
    isCreated: boolean;
}

/**
 * Parameters of the default workspace query.
 */
export interface IDefaultWorkspaceParams {
    /**
     * Whether creating the default workspace marks Getting started owed. Only the `/workspace` entry route sets it: a
     * default workspace created on the way to a shared link is opened as it is.
     */
    marksOnboarding?: boolean;
}

/**
 * Body of the update-workspace-details request: the fields the workspace admin page edits.
 */
export interface IUpdateWorkspaceDetailsBody
    extends Pick<IWorkspace, 'name' | 'description' | 'avatar' | 'links'> {}

export interface IUpdateWorkspaceDetailsParams
    extends IRequestUrlBodyParams<
        IGetWorkspaceUrlParams,
        IUpdateWorkspaceDetailsBody
    > {}

/**
 * Body of the remove-workspace-account request.
 */
export interface IRemoveWorkspaceAccountBody {
    /**
     * ID of the account to remove from the workspace.
     */
    accountId: string;
}

export interface IRemoveWorkspaceAccountParams
    extends IRequestUrlBodyParams<
        IGetWorkspaceUrlParams,
        IRemoveWorkspaceAccountBody
    > {}

/**
 * A single workspace as exported to a file, without its ID so an import is assigned a new one.
 */
export interface IWorkspaceExport {
    /**
     * Version of the export format.
     */
    version: 1;
    /**
     * The exported workspace.
     */
    workspace: Omit<IWorkspace, 'id'>;
}
