import { notFound } from 'next/navigation-server';
import type { ReactNode } from 'react';
import { LayoutWizardCreateExecuteActions } from '@/modules/governance/components/layoutWizardCreateExecuteActions';
import { featureFlags } from '@/shared/featureFlags';
import type { IWorkspaceAccountPageParams } from '@/shared/types';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { WorkspaceSectionGuard } from '../workspaceSectionGuard';

export interface ILayoutWizardCreateWorkspaceExecuteProps {
    /**
     * URL parameters of the layout.
     */
    params: Promise<IWorkspaceAccountPageParams>;
    /**
     * Children of the layout.
     */
    children?: ReactNode;
}

/**
 * Layout of `/account/{network}/{address}/create/execute`: the DAO's `/dao/…/create/execute` layout,
 * exiting to the transactions scoped to the account.
 *
 * The guard wraps the DAO layout, not the page: the DAO layout replaces the page with its error state when the DAO read
 * fails (a Safe, an unknown address), so a guard on the page would never run.
 */
export const LayoutWizardCreateWorkspaceExecute: React.FC<
    ILayoutWizardCreateWorkspaceExecuteProps
> = async (props) => {
    const { params, children } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const accountParams = await params;
    const { network, address } = accountParams;
    const accountId = workspaceAccountInfoUtils.getAccountId(accountParams);

    if (!workspaceAccountInfoUtils.isValidAccountId(accountId)) {
        notFound();
    }

    // The default exit, unless the entry point passed a `returnTo`: a layout has no search parameters, so the exit
    // is scoped to the path account.
    const exitPath = workspaceUrlUtils.getSectionUrl('transactions', {
        scope: workspaceUrlUtils.buildScope({ network, address }),
    });

    return (
        <WorkspaceSectionGuard
            accountId={accountId}
            section="create"
            subsection="execute"
        >
            <LayoutWizardCreateExecuteActions
                exitPath={exitPath}
                params={Promise.resolve({ network, addressOrEns: address })}
            >
                {children}
            </LayoutWizardCreateExecuteActions>
        </WorkspaceSectionGuard>
    );
};
