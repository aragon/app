// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
import { Page } from '@/shared/components/page';
import { featureFlags } from '@/shared/featureFlags';
import type { IPageSearchParams } from '@/shared/types';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { WorkspaceAccountOverviewPage } from '../workspaceAccountOverviewPage/workspaceAccountOverviewPage';
import { WorkspaceDetailsPageClient } from './workspaceDetailsPageClient';

export interface IWorkspaceDetailsPageProps {
    /**
     * Search parameters of the page, carrying the workspace selection.
     */
    searchParams: Promise<IPageSearchParams>;
}

/**
 * `/overview`: the overview of the workspace on "All accounts" (`WorkspaceDetailsPageClient`), the dashboard of the
 * account otherwise (`WorkspaceAccountOverviewPage`). The scope is resolved here, as a
 * layout cannot read the search parameters (`workspaceAccountInfoUtils.resolveSectionScope`).
 *
 * Nothing is prefetched for "All accounts": the page renders the workspace itself, which only exists in the
 * local-storage registry and is therefore resolved on the client (see `docs/projectDocs/createWorkspace.md`).
 */
export const WorkspaceDetailsPage: React.FC<
    IWorkspaceDetailsPageProps
> = async (props) => {
    const { searchParams } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const pageSearchParams = await searchParams;
    const scopeAccount = await workspaceAccountInfoUtils.resolveSectionScope(
        'overview',
        pageSearchParams,
    );

    if (scopeAccount != null) {
        return (
            <WorkspaceAccountOverviewPage
                account={scopeAccount}
                workspaceParams={workspaceUrlUtils.getUrlParams(
                    pageSearchParams,
                )}
            />
        );
    }

    return (
        <Page.Container>
            <WorkspaceDetailsPageClient />
        </Page.Container>
    );
};
