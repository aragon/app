// Imported from the page file (not the module barrel): the RSC pulls in server-only prefetch code that must stay
// out of the barrel's client graph.

import { DaoMembersPage } from '@/modules/governance/pages/daoMembersPage/daoMembersPage';
import { Page } from '@/shared/components/page';
import { WorkspaceAccountType } from '../../api/workspaceService';
import type { IWorkspaceScopeAccount } from '../../utils/workspaceAccountInfoUtils';
import type { IWorkspaceUrlParams } from '../../utils/workspaceUrlUtils';
import { workspaceMembersCount } from '../workspaceMembersPage/workspaceMembersConstants';
import { WorkspaceMembersPageClient } from '../workspaceMembersPage/workspaceMembersPageClient';

export interface IWorkspaceAccountMembersPageProps {
    /**
     * Account in scope, as `workspaceAccountInfoUtils.resolveSectionScope` resolved it.
     */
    account: IWorkspaceScopeAccount;
    /**
     * Workspace selection of the page, carried on by the fallbacks of the DAO members page.
     */
    workspaceParams: IWorkspaceUrlParams;
}

/**
 * `/members?scope={account}`: the members of one account, rendered by `WorkspaceMembersPage`. A Safe gets the
 * workspace members page narrowed to it (its owners), a DAO the DAO members page as is, with only the route
 * parameters adapted (it reads its DAO itself). See "Safe support by route" in `docs/projectDocs/createWorkspace.md`.
 */
export const WorkspaceAccountMembersPage: React.FC<
    IWorkspaceAccountMembersPageProps
> = (props) => {
    const { account, workspaceParams } = props;
    const { accountId, network, address, type } = account;

    switch (type) {
        case WorkspaceAccountType.SAFE:
            return (
                <Page.Container>
                    <WorkspaceMembersPageClient
                        key={accountId}
                        pageSize={workspaceMembersCount}
                    />
                </Page.Container>
            );
        case WorkspaceAccountType.DAO:
            return (
                <DaoMembersPage
                    key={accountId}
                    params={Promise.resolve({ network, addressOrEns: address })}
                    showFiltersAsDropdown={true}
                    workspaceParams={workspaceParams}
                />
            );
        default:
            return type satisfies never;
    }
};
