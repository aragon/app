// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
import { CreateProposalPage } from '@/modules/governance/pages/createProposalPage';
import { featureFlags } from '@/shared/featureFlags';
import type { IWorkspaceCreateProposalPageParams } from '@/shared/types';
import { WorkspaceGate } from '../../components/workspaceGate';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';

export interface IWorkspaceCreateProposalPageProps {
    /**
     * URL parameters of the page.
     */
    params: Promise<IWorkspaceCreateProposalPageParams>;
}

/**
 * Page of `/account/{network}/{address}/create/{pluginAddress}/proposal`: the DAO's create-proposal page, exiting to
 * the proposals scoped to the account when the reader cannot create the proposal. The layout guards the account; the
 * page renders `WorkspaceGate`, as it sits outside `LayoutWorkspace`.
 */
export const WorkspaceCreateProposalPage: React.FC<
    IWorkspaceCreateProposalPageProps
> = async (props) => {
    const { params } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const { network, address, pluginAddress } = await params;
    // Same default exit as the layout's close link, which a `returnTo` of the entry point overrides.
    const exitPath = workspaceUrlUtils.getSectionUrl('proposals', {
        scope: workspaceUrlUtils.buildScope({ network, address }),
    });

    return (
        <WorkspaceGate>
            <CreateProposalPage
                exitPath={exitPath}
                params={Promise.resolve({
                    network,
                    addressOrEns: address,
                    pluginAddress,
                })}
            />
        </WorkspaceGate>
    );
};
