import { notFound } from 'next/navigation-server';
import type { ReactNode } from 'react';
import { LayoutWizardCreateProposal } from '@/modules/governance/components/layoutWizardCreateProposal';
import { featureFlags } from '@/shared/featureFlags';
import type { IWorkspaceCreateProposalPageParams } from '@/shared/types';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { WorkspaceSectionGuard } from '../workspaceSectionGuard';

export interface ILayoutWizardCreateWorkspaceProposalProps {
    /**
     * URL parameters of the layout.
     */
    params: Promise<IWorkspaceCreateProposalPageParams>;
    /**
     * Children of the layout.
     */
    children?: ReactNode;
}

/**
 * Layout of `/account/{network}/{address}/create/{pluginAddress}/proposal`: the DAO's create-proposal layout,
 * exiting to the proposals scoped to the account.
 *
 * The guard wraps the DAO layout, not the page: the DAO layout replaces the page with its error state when the DAO read
 * fails (a Safe, an unknown address), so a guard on the page would never run.
 */
export const LayoutWizardCreateWorkspaceProposal: React.FC<
    ILayoutWizardCreateWorkspaceProposalProps
> = async (props) => {
    const { params, children } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const { network, address, pluginAddress } = await params;
    const accountId = workspaceAccountInfoUtils.getAccountId({
        network,
        address,
    });

    if (!workspaceAccountInfoUtils.isValidAccountId(accountId)) {
        notFound();
    }

    // The default exit, unless the entry point passed a `returnTo`: a layout has no search parameters, so the exit
    // is scoped to the path account.
    const exitPath = workspaceUrlUtils.getSectionUrl('proposals', {
        scope: workspaceUrlUtils.buildScope({ network, address }),
    });

    return (
        <WorkspaceSectionGuard
            accountId={accountId}
            section="create"
            subsection="proposal"
        >
            <LayoutWizardCreateProposal
                exitPath={exitPath}
                params={Promise.resolve({
                    network,
                    addressOrEns: address,
                    pluginAddress,
                })}
            >
                {children}
            </LayoutWizardCreateProposal>
        </WorkspaceSectionGuard>
    );
};
