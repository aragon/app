// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
import { CreatePolicyPage } from '@/modules/capitalFlow/pages/createPolicyPage';
import { featureFlags } from '@/shared/featureFlags';
import type { IWorkspaceCreatePolicyPageParams } from '@/shared/types';
import { WorkspaceGate } from '../../components/workspaceGate';

export interface IWorkspaceCreatePolicyPageProps {
    /**
     * URL parameters of the page.
     */
    params: Promise<IWorkspaceCreatePolicyPageParams>;
}

/**
 * `/account/{network}/{address}/create/{pluginAddress}/policy`: the DAO's create-policy wizard for a DAO account of a
 * workspace. The wizard reads the workspace route from the URL, so its exits and the proposal it publishes stay inside
 * the workspace; its layout (`LayoutWizardCreateWorkspacePolicy`) guards the account type.
 */
export const WorkspaceCreatePolicyPage: React.FC<
    IWorkspaceCreatePolicyPageProps
> = async (props) => {
    const { params } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const { network, address, pluginAddress } = await params;

    return (
        <WorkspaceGate>
            <CreatePolicyPage
                params={Promise.resolve({
                    network,
                    addressOrEns: address,
                    pluginAddress,
                })}
            />
        </WorkspaceGate>
    );
};
