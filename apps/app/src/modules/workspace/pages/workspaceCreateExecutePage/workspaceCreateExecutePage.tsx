// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
import { CreateExecuteActionsPage } from '@/modules/governance/pages/createExecuteActionsPage';
import { featureFlags } from '@/shared/featureFlags';
import type { IWorkspaceAccountPageParams } from '@/shared/types';
import { WorkspaceGate } from '../../components/workspaceGate';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';

export interface IWorkspaceCreateExecutePageProps {
    /**
     * URL parameters of the page.
     */
    params: Promise<IWorkspaceAccountPageParams>;
}

/**
 * Page of `/account/{network}/{address}/create/execute`: the DAO's direct-execute page, redirecting to the
 * transactions scoped to the account when the wallet cannot execute. The layout guards the account; the page renders
 * `WorkspaceGate`, as it sits outside `LayoutWorkspace`.
 */
export const WorkspaceCreateExecutePage: React.FC<
    IWorkspaceCreateExecutePageProps
> = async (props) => {
    const { params } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const { network, address } = await params;
    const exitPath = workspaceUrlUtils.getSectionUrl('transactions', {
        scope: workspaceUrlUtils.buildScope({ network, address }),
    });

    return (
        <WorkspaceGate>
            <CreateExecuteActionsPage
                exitPath={exitPath}
                params={Promise.resolve({ network, addressOrEns: address })}
            />
        </WorkspaceGate>
    );
};
