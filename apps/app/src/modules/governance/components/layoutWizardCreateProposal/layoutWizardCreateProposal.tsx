import { QueryClient } from '@tanstack/react-query';
import { unstable_rethrow } from 'next/navigation-server';
import type { ReactNode } from 'react';
import {
    type ILayoutWizardProps,
    LayoutWizard,
} from '@/modules/application/components/layouts/layoutWizard';
import { daoOptions, type IDao } from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import { PluginType } from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import { errorUtils } from '@/shared/utils/errorUtils';
import type { ICreateProposalPageParams } from '../../types';

export interface ILayoutWizardCreateProposalProps {
    /**
     * URL parameters of the create proposal page.
     */
    params: Promise<ICreateProposalPageParams>;
    /**
     * Exit of the wizard and link of its error state. Defaults to the proposals of the DAO.
     */
    exitPath?: string;
    /**
     * Children of the layout.
     */
    children?: ReactNode;
}

interface IWizardConfig {
    name: ILayoutWizardProps['name'];
    targetDaoAddress?: string;
    /**
     * ID of the linked account the process is installed on, if any.
     */
    linkedAccountId?: string;
}

const getWizardConfig = (dao: IDao, pluginAddress: string): IWizardConfig => {
    const processes = daoUtils.getDaoPlugins(dao, {
        type: PluginType.PROCESS,
        includeSubPlugins: false,
        includeLinkedAccounts: true,
    })!;

    const processPlugin = processes.find(
        ({ address }) => address.toLowerCase() === pluginAddress.toLowerCase(),
    );

    const pluginName = processPlugin
        ? daoUtils.getPluginName(processPlugin)
        : '';

    const nameSuffix = processes.length > 1 ? 'namePlugin' : 'name';
    const wizardName: ILayoutWizardProps['name'] = [
        `app.governance.layoutWizardCreateProposal.${nameSuffix}`,
        { plugin: pluginName },
    ];

    // Get target DAO address from plugin (for linked account targeting).
    // If plugin has daoAddress, it's installed on a linked account; otherwise it's on main DAO.
    const targetDaoAddress = processPlugin?.daoAddress ?? dao.address;

    const linkedAccountId =
        processPlugin != null &&
        daoUtils.isLinkedAccountPlugin(processPlugin, dao)
            ? daoUtils.resolvePluginDaoId(dao.id, processPlugin, dao)
            : undefined;

    return { name: wizardName, targetDaoAddress, linkedAccountId };
};

export const LayoutWizardCreateProposal: React.FC<
    ILayoutWizardCreateProposalProps
> = async (props) => {
    const { params, exitPath, children } = props;
    const { addressOrEns, network, pluginAddress } = await params;

    const queryClient = new QueryClient();
    let wizardConfig: IWizardConfig = { name: '' };

    const proposalsPageUrl =
        // biome-ignore lint/plugin/noLegacyDaoUrl: legacy route, the default exit of the DAO wizard; the workspace passes its own
        exitPath ?? `/dao/${network}/${addressOrEns}/proposals/`;

    try {
        const daoId = await daoUtils.resolveDaoId({ addressOrEns, network });
        const dao = await queryClient.fetchQuery(
            daoOptions({ urlParams: { id: daoId } }),
        );
        wizardConfig = getWizardConfig(dao, pluginAddress);

        // The actions a URL presets are composed for the linked account a process acts on, and their views need its
        // DAO at mount: fetched, not prefetched, so that a failed read ends in the error state below.
        if (wizardConfig.linkedAccountId != null) {
            await queryClient.fetchQuery(
                daoOptions({ urlParams: { id: wizardConfig.linkedAccountId } }),
            );
        }
    } catch (error: unknown) {
        // A malformed DAO URL ends in notFound() inside resolveDaoId; let Next render the 404
        // page instead of turning it into the generic error state.
        unstable_rethrow(error);
        const parsedError = errorUtils.serialize(error);
        const errorNamespace =
            'app.governance.layoutWizardCreateProposal.error';

        return (
            <Page.Error
                actionLink={proposalsPageUrl}
                error={parsedError}
                errorNamespace={errorNamespace}
            />
        );
    }

    return (
        <LayoutWizard
            exitPath={proposalsPageUrl}
            name={wizardConfig.name}
            params={params}
            queryClient={queryClient}
            targetDaoAddress={wizardConfig.targetDaoAddress}
        >
            {children}
        </LayoutWizard>
    );
};
