import { QueryClient } from '@tanstack/react-query';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import type { IDao, IDaoPolicy } from '@/shared/api/daoService';
import { daoOptions, daoPoliciesOptions } from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import type { DaoRoute } from '@/shared/hooks/useDaoRoute';
import { daoUtils } from '@/shared/utils/daoUtils';
import { errorUtils } from '@/shared/utils/errorUtils';
import type { IDaoPolicyDetailsPageParams } from '../../types';
import { DaoPolicyDetailsPageClient } from './daoPolicyDetailsPageClient';

export interface IDaoPolicyDetailsPageProps {
    /**
     * DAO policy details page parameters.
     */
    params: Promise<IDaoPolicyDetailsPageParams>;
    /**
     * Route of the page, a workspace route when the page is one of a workspace account. A server page cannot read the
     * route of the client, so the workspace page passes it.
     */
    route?: DaoRoute;
}

export const DaoPolicyDetailsPage: React.FC<
    IDaoPolicyDetailsPageProps
> = async (props) => {
    const { params, route = { kind: 'dao' } } = props;
    const { id, addressOrEns, network } = await params;
    // The settings of the account the policy belongs to, inside the workspace when the page runs in one.
    const settingsUrl = workspaceUrlUtils.getDaoAccountUrl(
        route,
        { network, address: addressOrEns },
        'settings',
    );

    const daoId = await daoUtils.resolveDaoId({ addressOrEns, network });
    const queryClient = new QueryClient();

    let dao: IDao;
    let policies: IDaoPolicy[];

    try {
        dao = await queryClient.fetchQuery(
            daoOptions({ urlParams: { id: daoId } }),
        );
        policies = await queryClient.fetchQuery(
            daoPoliciesOptions({
                urlParams: {
                    network: dao.network,
                    daoAddress: dao.address,
                },
            }),
        );
    } catch (error: unknown) {
        const parsedError = errorUtils.serialize(error);
        const errorNamespace = 'app.settings.daoPolicyDetailsPage.error';
        return (
            <Page.Error
                actionLink={settingsUrl}
                error={parsedError}
                errorNamespace={errorNamespace}
            />
        );
    }

    const policy = policies.find(
        (p) => p.address.toLowerCase() === id.toLowerCase(),
    );

    if (!policy) {
        const error = new AragonBackendServiceError(
            AragonBackendServiceError.notFoundCode,
            'Policy not found',
            404,
        );
        const parsedError = errorUtils.serialize(error);
        const errorNamespace = 'app.settings.daoPolicyDetailsPage.error';
        return (
            <Page.Error
                actionLink={settingsUrl}
                error={parsedError}
                errorNamespace={errorNamespace}
            />
        );
    }

    // id is the policy address
    const policyAddress = id;

    return (
        <Page.Container queryClient={queryClient}>
            <DaoPolicyDetailsPageClient address={policyAddress} daoId={daoId} />
        </Page.Container>
    );
};
