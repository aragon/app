import { notFound } from 'next/navigation-server';
import type { ComponentType, ReactNode } from 'react';
import { LayoutWizardCreatePolicy } from '@/modules/capitalFlow/components/layoutWizardCreatePolicy';
import { LayoutWizardCreateProcess } from '@/modules/createDao/components/layoutWizardCreateProcess';
import { LayoutWizardCreateProposal } from '@/modules/governance/components/layoutWizardCreateProposal';
import type { Network } from '@/shared/api/daoService';
import { featureFlags } from '@/shared/featureFlags';
import type { IWorkspaceCreateWizardPageParams } from '@/shared/types';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import type { IWorkspaceNetworkAddress } from '../../utils/workspaceUtils';
import { WorkspaceSectionGuard } from '../workspaceSectionGuard';

/**
 * Wizard of `/account/{network}/{address}/create/{pluginAddress}/{wizard}`, also its `create` subsection.
 */
export type WorkspaceCreateWizard = 'proposal' | 'process' | 'policy';

/**
 * Props every DAO wizard layout takes.
 */
interface IDaoWizardLayoutProps {
    /**
     * DAO route parameters of the wizard.
     */
    params: Promise<{
        network: Network;
        addressOrEns: string;
        pluginAddress: string;
    }>;
    /**
     * Path the close link of the wizard leads to.
     */
    exitPath?: string;
    /**
     * Page of the wizard.
     */
    children?: ReactNode;
}

/**
 * The settings of the account, scoped to it: where the process and policy wizards are started from.
 */
const getSettingsExitPath = (account: IWorkspaceNetworkAddress) =>
    workspaceUrlUtils.getAccountUrl(account, 'settings', {
        scope: workspaceUrlUtils.buildScope(account),
    });

/**
 * DAO layout of each wizard and the default exit of its close link, used unless the entry point passed a `returnTo`.
 * A layout has no search parameters, so the exit is scoped to the path account: the page the wizard is started from.
 */
const wizardLayouts: Record<
    WorkspaceCreateWizard,
    {
        Layout: ComponentType<IDaoWizardLayoutProps>;
        getExitPath: (account: IWorkspaceNetworkAddress) => string;
    }
> = {
    proposal: {
        Layout: LayoutWizardCreateProposal,
        getExitPath: (account) =>
            workspaceUrlUtils.getSectionUrl('proposals', {
                scope: workspaceUrlUtils.buildScope(account),
            }),
    },
    process: {
        Layout: LayoutWizardCreateProcess,
        getExitPath: getSettingsExitPath,
    },
    policy: {
        Layout: LayoutWizardCreatePolicy,
        getExitPath: getSettingsExitPath,
    },
};

/**
 * Default exit of a wizard, for the close link of its layout and the guards of its page.
 * @param wizard - Wizard to exit.
 * @param account - Account of the wizard.
 * @returns The exit path, scoped to the account.
 */
export const getWorkspaceWizardExitPath = (
    wizard: WorkspaceCreateWizard,
    account: IWorkspaceNetworkAddress,
): string => wizardLayouts[wizard].getExitPath(account);

export interface ILayoutWizardCreateWorkspaceProps {
    /**
     * Wizard the layout renders.
     */
    wizard: WorkspaceCreateWizard;
    /**
     * URL parameters of the layout.
     */
    params: Promise<IWorkspaceCreateWizardPageParams>;
    /**
     * Children of the layout.
     */
    children?: ReactNode;
}

/**
 * Layout of `/account/{network}/{address}/create/{pluginAddress}/{wizard}`: the DAO's layout of the wizard, for a DAO
 * account of a workspace.
 *
 * The guard wraps the DAO layout, not the page: the DAO layout replaces the page with its error state when the DAO read
 * fails (a Safe, an unknown address), so a guard on the page would never run.
 */
export const LayoutWizardCreateWorkspace: React.FC<
    ILayoutWizardCreateWorkspaceProps
> = async (props) => {
    const { wizard, params, children } = props;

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

    const { Layout } = wizardLayouts[wizard];

    return (
        <WorkspaceSectionGuard
            accountId={accountId}
            section="create"
            subsection={wizard}
        >
            <Layout
                exitPath={getWorkspaceWizardExitPath(wizard, {
                    network,
                    address,
                })}
                params={Promise.resolve({
                    network,
                    addressOrEns: address,
                    pluginAddress,
                })}
            >
                {children}
            </Layout>
        </WorkspaceSectionGuard>
    );
};
