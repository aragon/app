// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
import { Page } from '@/shared/components/page';
import { featureFlags } from '@/shared/featureFlags';
import type { IPageSearchParams } from '@/shared/types';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { WorkspaceAccountMembersPage } from '../workspaceAccountMembersPage/workspaceAccountMembersPage';
import { workspaceMembersCount } from './workspaceMembersConstants';
import { WorkspaceMembersPageClient } from './workspaceMembersPageClient';

export interface IWorkspaceMembersPageProps {
    /**
     * Search parameters of the page, carrying the workspace selection.
     */
    searchParams: Promise<IPageSearchParams>;
}

/**
 * `/members`: the aggregated members of the workspace on "All accounts", the members of the account otherwise
 * (`WorkspaceAccountMembersPage`). The scope is resolved here, as a layout cannot read the search parameters
 * (`workspaceAccountInfoUtils.resolveSectionScope`).
 *
 * Nothing is prefetched for "All accounts": the member query needs the account list, which only exists in the
 * local-storage registry and is therefore resolved on the client (see `docs/projectDocs/createWorkspace.md`).
 */
export const WorkspaceMembersPage: React.FC<
    IWorkspaceMembersPageProps
> = async (props) => {
    const { searchParams } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const pageSearchParams = await searchParams;
    const scopeAccount = await workspaceAccountInfoUtils.resolveSectionScope(
        'members',
        pageSearchParams,
    );

    if (scopeAccount != null) {
        return (
            <WorkspaceAccountMembersPage
                account={scopeAccount}
                workspaceParams={workspaceUrlUtils.getUrlParams(
                    pageSearchParams,
                )}
            />
        );
    }

    return (
        <Page.Container>
            <WorkspaceMembersPageClient pageSize={workspaceMembersCount} />
        </Page.Container>
    );
};
