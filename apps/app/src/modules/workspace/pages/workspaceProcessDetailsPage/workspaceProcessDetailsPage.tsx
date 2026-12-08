// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
// Imported from the page file (not the module barrel): the RSC pulls in server-only code that must stay out of the
// barrel's client graph.
import { DaoProcessDetailsPage } from '@/modules/settings/pages/daoProcessDetailsPage/daoProcessDetailsPage';
import { featureFlags } from '@/shared/featureFlags';
import type {
    IPageSearchParams,
    IWorkspaceAccountProcessPageParams,
} from '@/shared/types';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';

export interface IWorkspaceProcessDetailsPageProps {
    /**
     * URL parameters of the page.
     */
    params: Promise<IWorkspaceAccountProcessPageParams>;
    /**
     * Search parameters of the page, carrying the workspace selection.
     */
    searchParams?: Promise<IPageSearchParams>;
}

/**
 * `/account/{network}/{address}/settings/{slug}`: details of one governance process of a DAO account of a workspace, linked from its settings.
 *
 * Processes exist for a DAO alone, so a Safe that reaches the URL is a 404, as any account page its type does not have
 * (the settings section itself serves both types, so `WorkspaceSectionGuard` cannot tell). The DAO page is rendered as
 * is: its client part reads the workspace route from the URL, and its server part gets it for its fallbacks.
 */
export const WorkspaceProcessDetailsPage: React.FC<
    IWorkspaceProcessDetailsPageProps
> = async (props) => {
    const { params, searchParams } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const { network, address, slug } = await params;
    const accountType = await workspaceAccountInfoUtils.resolveAccountType(
        workspaceAccountInfoUtils.getAccountId({ network, address }),
    );

    switch (accountType) {
        case WorkspaceAccountType.SAFE:
            return notFound();
        case WorkspaceAccountType.DAO:
            break;
        default:
            return accountType satisfies never;
    }

    return (
        <DaoProcessDetailsPage
            params={Promise.resolve({ network, addressOrEns: address, slug })}
            route={workspaceUrlUtils.getWorkspaceRoute(
                (await searchParams) ?? {},
            )}
        />
    );
};
