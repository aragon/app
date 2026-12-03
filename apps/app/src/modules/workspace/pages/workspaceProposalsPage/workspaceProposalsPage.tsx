// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
import { Page } from '@/shared/components/page';
import { featureFlags } from '@/shared/featureFlags';
import type { IPageSearchParams } from '@/shared/types';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { WorkspaceProposalsPageClient } from './workspaceProposalsPageClient';

export interface IWorkspaceProposalsPageProps {
    /**
     * Search parameters of the page, carrying the workspace selection.
     */
    searchParams: Promise<IPageSearchParams>;
}

/**
 * Number of proposals read per page. Matches the DAO proposals page; the workspace API caps the page size at 50.
 */
export const workspaceProposalsCount = 10;

/**
 * `/proposals`: the proposals of the scope, every account of the workspace or one DAO account. A Safe has no proposals,
 * so `/proposals?scope={safe}` redirects to its overview (`workspaceAccountInfoUtils.resolveSectionScope`).
 *
 * The client is keyed by the scope, so its tabs and filters start over when the scope changes.
 *
 * Nothing is prefetched: the proposal queries need the account list, which only exists in the local-storage
 * registry and is therefore resolved on the client (see `docs/projectDocs/createWorkspace.md`).
 */
export const WorkspaceProposalsPage: React.FC<
    IWorkspaceProposalsPageProps
> = async (props) => {
    const { searchParams } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    // Validates the scope, redirecting a URL that cannot be served; the client resolves the accounts it reads.
    const scopeAccount = await workspaceAccountInfoUtils.resolveSectionScope(
        'proposals',
        await searchParams,
    );

    return (
        <Page.Container>
            <WorkspaceProposalsPageClient
                key={scopeAccount?.accountId}
                pageSize={workspaceProposalsCount}
            />
        </Page.Container>
    );
};
