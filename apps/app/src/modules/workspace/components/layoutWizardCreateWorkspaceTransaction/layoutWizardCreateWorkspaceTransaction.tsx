import { notFound } from 'next/navigation-server';
import type { ReactNode } from 'react';
import { LayoutWizard } from '@/modules/application/components/layouts/layoutWizard';
import { featureFlags } from '@/shared/featureFlags';
import type { IWorkspaceAccountPageParams } from '@/shared/types';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { WorkspaceSectionGuard } from '../workspaceSectionGuard';

export interface ILayoutWizardCreateWorkspaceTransactionProps {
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
 * Wizard layout of the create-transaction flow of a Safe account, exiting to the transactions scoped to that account.
 * Checks the `workspaces` flag itself, so with the flag off the route is a plain 404 rather than a 404 inside the
 * wizard. A path that does not name an account is a 404 too: a transaction is always created on one account.
 *
 * The guard wraps the wizard layout and is the only account check on the route: a DAO and an unknown account are
 * both a 404.
 */
export const LayoutWizardCreateWorkspaceTransaction: React.FC<
    ILayoutWizardCreateWorkspaceTransactionProps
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
            subsection="transaction"
        >
            <LayoutWizard
                exitPath={exitPath}
                name="app.workspace.layoutWizardCreateWorkspaceTransaction.name"
            >
                {children}
            </LayoutWizard>
        </WorkspaceSectionGuard>
    );
};
