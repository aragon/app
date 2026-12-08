import { notFound } from 'next/navigation-server';
import type { ReactNode } from 'react';
import { LayoutWizardCreatePolicy } from '@/modules/capitalFlow/components/layoutWizardCreatePolicy';
import { featureFlags } from '@/shared/featureFlags';
import type { IWorkspaceCreatePolicyPageParams } from '@/shared/types';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { WorkspaceSectionGuard } from '../workspaceSectionGuard';

export interface ILayoutWizardCreateWorkspacePolicyProps {
    /**
     * URL parameters of the layout.
     */
    params: Promise<IWorkspaceCreatePolicyPageParams>;
    /**
     * Children of the layout.
     */
    children?: ReactNode;
}

/**
 * Layout of `/account/{network}/{address}/create/{pluginAddress}/policy`: the DAO's create-policy layout, exiting to
 * the settings of the account, where the wizard is started from.
 *
 * The guard wraps the DAO layout, not the page: the DAO layout replaces the page with its error state when the DAO read
 * fails (a Safe, an unknown address), so a guard on the page would never run.
 */
export const LayoutWizardCreateWorkspacePolicy: React.FC<
    ILayoutWizardCreateWorkspacePolicyProps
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
    const exitPath = workspaceUrlUtils.getAccountUrl(
        { network, address },
        'settings',
        { scope: workspaceUrlUtils.buildScope({ network, address }) },
    );

    return (
        <WorkspaceSectionGuard
            accountId={accountId}
            section="create"
            subsection="policy"
        >
            <LayoutWizardCreatePolicy
                exitPath={exitPath}
                params={Promise.resolve({
                    network,
                    addressOrEns: address,
                    pluginAddress,
                })}
            >
                {children}
            </LayoutWizardCreatePolicy>
        </WorkspaceSectionGuard>
    );
};
