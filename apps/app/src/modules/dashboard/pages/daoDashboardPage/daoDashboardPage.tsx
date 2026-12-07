import type { IWorkspaceUrlParams } from '@/modules/workspace/utils/workspaceUrlUtils';
import { cmsService } from '@/shared/api/cmsService';
import { Page } from '@/shared/components/page';
import type { IDaoPageParams } from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import { networkUtils } from '@/shared/utils/networkUtils';
import { DaoDashboardPageClient } from './daoDashboardPageClient';

export interface IDaoDashboardPageProps {
    /**
     * DAO page parameters.
     */
    params: Promise<IDaoPageParams>;
    /**
     * Workspace selection of the page, set when the dashboard is the overview of a workspace account.
     */
    workspaceParams?: IWorkspaceUrlParams;
}

export const DaoDashboardPage: React.FC<IDaoDashboardPageProps> = async (
    props,
) => {
    const { params, workspaceParams } = props;
    const daoPageParams = await params;

    if (!networkUtils.isValidNetwork(daoPageParams.network)) {
        // invalid network handled in DAO layout
        return null;
    }

    const [daoId, featuredDelegates] = await Promise.all([
        daoUtils.resolveDaoId(daoPageParams),
        cmsService.getFeaturedDelegates(),
    ]);

    return (
        <Page.Container>
            <DaoDashboardPageClient
                daoId={daoId}
                featuredDelegates={featuredDelegates}
                workspaceParams={workspaceParams}
            />
        </Page.Container>
    );
};
