import { QueryClient } from '@tanstack/react-query';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import { daoOverridesOptions } from '@/shared/api/cmsService';
import { daoService } from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import { RedirectToUrl } from '@/shared/components/redirectToUrl';
import type { DaoRoute } from '@/shared/hooks/useDaoRoute';
import { PluginType } from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import { daoVisibilityUtils } from '@/shared/utils/daoVisibilityUtils';
import { errorUtils } from '@/shared/utils/errorUtils';
import type { IDaoProcessDetailsPageParams } from '../../types';
import { DaoProcessDetailsPageClient } from './daoProcessDetailsPageClient';

export interface IDaoProcessDetailsPageProps {
    /**
     * DAO member page parameters.
     */
    params: Promise<IDaoProcessDetailsPageParams>;
    /**
     * Route of the page, a workspace route when the page is one of a workspace account. A server page cannot read the
     * route of the client, so the workspace page passes it.
     */
    route?: DaoRoute;
}

export const DaoProcessDetailsPage: React.FC<
    IDaoProcessDetailsPageProps
> = async (props) => {
    const { params, route = { kind: 'dao' } } = props;
    const { slug, addressOrEns, network } = await params;
    // The settings of the account the process belongs to, inside the workspace when the page runs in one.
    const settingsUrl = workspaceUrlUtils.getDaoAccountUrl(
        route,
        { network, address: addressOrEns },
        'settings',
    );

    const daoId = await daoUtils.resolveDaoId({ addressOrEns, network });
    const dao = await daoService.getDao({ urlParams: { id: daoId } });

    const queryClient = new QueryClient();
    const daoOverrides = await queryClient.fetchQuery(daoOverridesOptions());
    const daoOverride = daoOverrides[daoId];

    const allMatchingPlugins =
        daoUtils.getDaoPlugins(dao, {
            slug: slug.toLowerCase(),
            type: PluginType.PROCESS,
            includeSubPlugins: true,
            includeLinkedAccounts: true,
        }) ?? [];

    const plugins = daoVisibilityUtils.filterHiddenPlugins(
        allMatchingPlugins,
        daoOverride,
    );

    if (plugins.length === 0 && allMatchingPlugins.length > 0) {
        return <RedirectToUrl url={settingsUrl} />;
    }

    if (plugins.length === 0) {
        const error = new AragonBackendServiceError(
            AragonBackendServiceError.notFoundCode,
            'Process not found',
            404,
        );
        const parsedError = errorUtils.serialize(error);
        const errorNamespace = 'app.settings.daoProcessDetailsPage.error';
        return (
            <Page.Error
                actionLink={settingsUrl}
                error={parsedError}
                errorNamespace={errorNamespace}
            />
        );
    }

    return (
        <Page.Container>
            <DaoProcessDetailsPageClient daoId={daoId} slug={slug} />
        </Page.Container>
    );
};
