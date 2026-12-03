// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
// Imported from the page file (not the module barrel): the RSC pulls in server-only prefetch code that must stay
// out of the barrel's client graph.
import { DaoProposalDetailsPage } from '@/modules/governance/pages/daoProposalDetailsPage/daoProposalDetailsPage';
import { featureFlags } from '@/shared/featureFlags';
import type {
    IPageSearchParams,
    IWorkspaceAccountProposalPageParams,
} from '@/shared/types';
import { WorkspaceSectionGuard } from '../../components/workspaceSectionGuard';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';

export interface IWorkspaceProposalDetailsPageProps {
    /**
     * URL parameters of the page.
     */
    params: Promise<IWorkspaceAccountProposalPageParams>;
    /**
     * Search parameters of the page, carrying the workspace selection.
     */
    searchParams?: Promise<IPageSearchParams>;
}

/**
 * Details of one proposal of one account of a workspace.
 *
 * Proposals exist for a DAO alone, so this is the DAO branch only: the DAO proposal details page is rendered as is
 * and only the shape of the route parameters is adapted. `WorkspaceSectionGuard`, as the proposals section, 404s a
 * Safe that reaches the URL.
 *
 * The workspace selection is passed on, so the breadcrumbs stay inside the workspace (Account / Proposals / Proposal).
 *
 * Deliberately deferred: its error `actionLink` resolves to `/dao/…`, as do the voter, publisher and settings links of
 * its nested plugin components, so a reader who uses one leaves the workspace. The rewiring is held back until the
 * rest of the workspace migration lands and every call site is visible.
 */
export const WorkspaceProposalDetailsPage: React.FC<
    IWorkspaceProposalDetailsPageProps
> = async (props) => {
    const { params, searchParams } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const { network, address, proposalSlug } = await params;
    const accountId = workspaceAccountInfoUtils.getAccountId({
        network,
        address,
    });
    const workspaceParams = workspaceUrlUtils.getUrlParams(
        (await searchParams) ?? {},
    );

    return (
        <WorkspaceSectionGuard accountId={accountId} section="proposals">
            <DaoProposalDetailsPage
                params={Promise.resolve({
                    network,
                    addressOrEns: address,
                    proposalSlug,
                })}
                workspaceParams={workspaceParams}
            />
        </WorkspaceSectionGuard>
    );
};
