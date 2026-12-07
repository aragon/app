import type { IWorkspaceUrlParams } from '@/modules/workspace/utils/workspaceUrlUtils';
import { Page } from '@/shared/components/page';
import { featureFlags } from '@/shared/featureFlags';
import type { IDaoPageParams } from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import { networkUtils } from '@/shared/utils/networkUtils';
import { DaoSettingsPageClient } from './daoSettingsPageClient';

export interface IDaoSettingsPageProps {
    /**
     * DAO page parameters.
     */
    params: Promise<IDaoPageParams>;
    /**
     * Workspace selection of the page, set when the settings are the ones of a workspace account: the permissions
     * link then leads to the permissions of the workspace account instead of the DAO page.
     */
    workspaceParams?: IWorkspaceUrlParams;
}

export const DaoSettingsPage: React.FC<IDaoSettingsPageProps> = async (
    props,
) => {
    const { params, workspaceParams } = props;
    const daoPageParams = await params;

    if (!networkUtils.isValidNetwork(daoPageParams.network)) {
        // invalid network handled in DAO layout
        return null;
    }

    const daoId = await daoUtils.resolveDaoId(daoPageParams);
    const isLinkedAccountEnabled =
        await featureFlags.isEnabled('linkedAccount');
    const isAutomationEnabled = await featureFlags.isEnabled(
        'capitalFlowAutomation',
    );

    return (
        <Page.Container>
            <Page.Content>
                <DaoSettingsPageClient
                    daoId={daoId}
                    isAutomationEnabled={isAutomationEnabled}
                    isLinkedAccountEnabled={isLinkedAccountEnabled}
                    workspaceParams={workspaceParams}
                />
            </Page.Content>
        </Page.Container>
    );
};
