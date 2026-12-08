// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
import { CreateProcessPage } from '@/modules/createDao/pages/createProcessPage';
import { featureFlags } from '@/shared/featureFlags';
import type { IWorkspaceCreateProcessPageParams } from '@/shared/types';
import { WorkspaceGate } from '../../components/workspaceGate';

export interface IWorkspaceCreateProcessPageProps {
    /**
     * URL parameters of the page.
     */
    params: Promise<IWorkspaceCreateProcessPageParams>;
}

/**
 * `/account/{network}/{address}/create/{pluginAddress}/process`: the DAO's create-process wizard for a DAO account of a
 * workspace. The wizard reads the workspace route from the URL, so its exits and the proposal it publishes stay inside
 * the workspace; its layout (`LayoutWizardCreateWorkspaceProcess`) guards the account type.
 */
export const WorkspaceCreateProcessPage: React.FC<
    IWorkspaceCreateProcessPageProps
> = async (props) => {
    const { params } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const { network, address, pluginAddress } = await params;

    return (
        <WorkspaceGate>
            <CreateProcessPage
                params={Promise.resolve({
                    network,
                    addressOrEns: address,
                    pluginAddress,
                })}
            />
        </WorkspaceGate>
    );
};
