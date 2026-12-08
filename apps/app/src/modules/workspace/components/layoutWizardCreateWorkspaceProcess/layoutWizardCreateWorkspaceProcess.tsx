import { notFound } from 'next/navigation-server';
import type { ReactNode } from 'react';
import { LayoutWizardCreateProcess } from '@/modules/createDao/components/layoutWizardCreateProcess';
import { featureFlags } from '@/shared/featureFlags';
import type { IWorkspaceCreateProcessPageParams } from '@/shared/types';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { WorkspaceSectionGuard } from '../workspaceSectionGuard';

export interface ILayoutWizardCreateWorkspaceProcessProps {
    /**
     * URL parameters of the layout.
     */
    params: Promise<IWorkspaceCreateProcessPageParams>;
    /**
     * Children of the layout.
     */
    children?: ReactNode;
}

/**
 * Layout of `/account/{network}/{address}/create/{pluginAddress}/process`: the DAO's create-process layout, exiting to
 * the settings of the account, where the wizard is started from.
 *
 * The guard wraps the DAO layout, not the page: the DAO layout replaces the page with its error state when the DAO read
 * fails (a Safe, an unknown address), so a guard on the page would never run.
 */
export const LayoutWizardCreateWorkspaceProcess: React.FC<
    ILayoutWizardCreateWorkspaceProcessProps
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
            subsection="process"
        >
            <LayoutWizardCreateProcess
                exitPath={exitPath}
                params={Promise.resolve({
                    network,
                    addressOrEns: address,
                    pluginAddress,
                })}
            >
                {children}
            </LayoutWizardCreateProcess>
        </WorkspaceSectionGuard>
    );
};
