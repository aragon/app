// Imported from the page file (not the module barrel): the RSC pulls in server-only prefetch code that must stay
// out of the barrel's client graph.

import { DaoDashboardPage } from '@/modules/dashboard/pages/daoDashboardPage/daoDashboardPage';
import { Page } from '@/shared/components/page';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { WorkspaceDaoBoundary } from '../../components/workspaceDaoBoundary';
import type { IWorkspaceScopeAccount } from '../../utils/workspaceAccountInfoUtils';
import type { IWorkspaceUrlParams } from '../../utils/workspaceUrlUtils';
import { WorkspaceSafeDashboardPageClient } from './workspaceSafeDashboardPageClient';

export interface IWorkspaceAccountOverviewPageProps {
    /**
     * Account in scope, as `workspaceAccountInfoUtils.resolveSectionScope` resolved it.
     */
    account: IWorkspaceScopeAccount;
    /**
     * Workspace selection of the page, carried on by the links of the DAO dashboard.
     */
    workspaceParams: IWorkspaceUrlParams;
}

/**
 * `/overview?scope={account}`: the dashboard of one account, a DAO or a Safe, rendered by `WorkspaceDetailsPage`.
 *
 * The DAO branch renders the DAO dashboard page as is rather than reimplementing it: it already owns the CMS read its
 * client needs and its own page container, and a workspace DAO account ID is a DAO ID, so the only adaptation is the
 * shape of the route parameters. `resolveDaoId` rebuilds the very ID this page was given — it reaches the network
 * only for an ENS name, which an account ID never is. The DAO is read and hydrated first, as `LayoutDao` does.
 *
 * See "Safe support by route" in `docs/projectDocs/createWorkspace.md`.
 */
export const WorkspaceAccountOverviewPage: React.FC<
    IWorkspaceAccountOverviewPageProps
> = (props) => {
    const { account, workspaceParams } = props;
    const { accountId, network, address, type } = account;

    switch (type) {
        case WorkspaceAccountType.SAFE:
            return (
                <Page.Container>
                    <WorkspaceSafeDashboardPageClient
                        address={address}
                        key={accountId}
                        network={network}
                    />
                </Page.Container>
            );
        case WorkspaceAccountType.DAO:
            return (
                <WorkspaceDaoBoundary daoId={accountId} key={accountId}>
                    <DaoDashboardPage
                        params={Promise.resolve({
                            network,
                            addressOrEns: address,
                        })}
                        workspaceParams={workspaceParams}
                    />
                </WorkspaceDaoBoundary>
            );
        default:
            return type satisfies never;
    }
};
