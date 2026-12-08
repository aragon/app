// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
// Imported from the page file (not the module barrel): the RSC pulls in server-only code that must stay out of the
// barrel's client graph.
import { DaoPolicyDetailsPage } from '@/modules/settings/pages/daoPolicyDetailsPage/daoPolicyDetailsPage';
import { featureFlags } from '@/shared/featureFlags';
import type {
    IPageSearchParams,
    IWorkspaceAccountPolicyPageParams,
} from '@/shared/types';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';

export interface IWorkspacePolicyDetailsPageProps {
    /**
     * URL parameters of the page.
     */
    params: Promise<IWorkspaceAccountPolicyPageParams>;
    /**
     * Search parameters of the page, carrying the workspace selection.
     */
    searchParams?: Promise<IPageSearchParams>;
}

/**
 * `/account/{network}/{address}/settings/automations/{id}`: details of one automation policy of a DAO account of a workspace, linked from its settings.
 *
 * Policies exist for a DAO alone, so a Safe that reaches the URL is a 404, as any account page its type does not have
 * (the settings section itself serves both types, so `WorkspaceSectionGuard` cannot tell). The DAO page is rendered as
 * is: its client part reads the workspace route from the URL, and its server part gets it for its fallbacks.
 */
export const WorkspacePolicyDetailsPage: React.FC<
    IWorkspacePolicyDetailsPageProps
> = async (props) => {
    const { params, searchParams } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const { network, address, id } = await params;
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
        <DaoPolicyDetailsPage
            params={Promise.resolve({ network, addressOrEns: address, id })}
            route={workspaceUrlUtils.getWorkspaceRoute(
                (await searchParams) ?? {},
            )}
        />
    );
};
