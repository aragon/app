// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
import { CreateProposalPage } from '@/modules/governance/pages/createProposalPage';
import { featureFlags } from '@/shared/featureFlags';
import type { IWorkspaceCreateProposalPageParams } from '@/shared/types';
import { WorkspaceGate } from '../../components/workspaceGate';

export interface IWorkspaceCreateProposalPageProps {
    /**
     * URL parameters of the page.
     */
    params: Promise<IWorkspaceCreateProposalPageParams>;
}

/**
 * Page of `/account/{network}/{address}/create/{pluginAddress}/proposal`: the DAO's create-proposal page. The
 * layout guards the account; the page renders `WorkspaceGate`, as it sits outside `LayoutWorkspace`.
 */
export const WorkspaceCreateProposalPage: React.FC<
    IWorkspaceCreateProposalPageProps
> = async (props) => {
    const { params } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const { network, address, pluginAddress } = await params;

    return (
        <WorkspaceGate>
            <CreateProposalPage
                params={Promise.resolve({
                    network,
                    addressOrEns: address,
                    pluginAddress,
                })}
            />
        </WorkspaceGate>
    );
};
