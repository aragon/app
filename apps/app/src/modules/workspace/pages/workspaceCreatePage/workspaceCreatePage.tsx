// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
import type { ComponentType } from 'react';
import { CreatePolicyPage } from '@/modules/capitalFlow/pages/createPolicyPage';
import { CreateProcessPage } from '@/modules/createDao/pages/createProcessPage';
import { CreateProposalPage } from '@/modules/governance/pages/createProposalPage';
import type { Network } from '@/shared/api/daoService';
import { featureFlags } from '@/shared/featureFlags';
import type { IWorkspaceCreateWizardPageParams } from '@/shared/types';
import {
    getWorkspaceWizardExitPath,
    type WorkspaceCreateWizard,
} from '../../components/layoutWizardCreateWorkspace';
import { WorkspaceGate } from '../../components/workspaceGate';

/**
 * Props every DAO wizard page takes.
 */
interface IDaoWizardPageProps {
    /**
     * DAO route parameters of the wizard.
     */
    params: Promise<{
        network: Network;
        addressOrEns: string;
        pluginAddress: string;
    }>;
    /**
     * Where the page sends a reader who cannot run the wizard, for the pages that have such a guard.
     */
    exitPath?: string;
}

/**
 * DAO page of each wizard.
 */
const wizardPages: Record<
    WorkspaceCreateWizard,
    ComponentType<IDaoWizardPageProps>
> = {
    proposal: CreateProposalPage,
    process: CreateProcessPage,
    policy: CreatePolicyPage,
};

export interface IWorkspaceCreatePageProps {
    /**
     * Wizard the page renders.
     */
    wizard: WorkspaceCreateWizard;
    /**
     * URL parameters of the page.
     */
    params: Promise<IWorkspaceCreateWizardPageParams>;
}

/**
 * Page of `/account/{network}/{address}/create/{pluginAddress}/{wizard}`: the DAO's page of the wizard, for a DAO
 * account of a workspace. The wizard reads the workspace route from the URL, so its links and the proposal it
 * publishes stay inside the workspace. The layout (`LayoutWizardCreateWorkspace`) guards the account type; the page
 * renders `WorkspaceGate`, as it sits outside `LayoutWorkspace`.
 */
export const WorkspaceCreatePage: React.FC<IWorkspaceCreatePageProps> = async (
    props,
) => {
    const { wizard, params } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const { network, address, pluginAddress } = await params;
    const Page = wizardPages[wizard];

    return (
        <WorkspaceGate>
            <Page
                exitPath={getWorkspaceWizardExitPath(wizard, {
                    network,
                    address,
                })}
                params={Promise.resolve({
                    network,
                    addressOrEns: address,
                    pluginAddress,
                })}
            />
        </WorkspaceGate>
    );
};
