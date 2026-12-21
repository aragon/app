import {
    type WorkspaceUrlQuery,
    workspaceUrlUtils,
} from '@/modules/workspace/utils/workspaceUrlUtils';
import type { IDao, IDaoPlugin } from '@/shared/api/daoService';
import type { DaoRoute } from '@/shared/hooks/useDaoRoute';
import { daoUtils } from '@/shared/utils/daoUtils';
import type { IProposal } from '../../api/governanceService';
import { proposalUtils } from '../proposalUtils';

/** Builds destinations shared by DAO and workspace proposal flows. */
class ProposalUrlUtils {
    /** Links to the proposal on its owning account, preserving the workspace selection. */
    getProposalUrl = (
        route: DaoRoute,
        proposal: Pick<
            IProposal,
            'network' | 'daoAddress' | 'incrementalId' | 'pluginAddress'
        >,
        dao: IDao | undefined,
        slug = proposalUtils.getProposalSlug(proposal, dao),
    ): string | undefined => {
        if (slug == null) {
            return undefined;
        }
        // The DAO itself (with its ENS name) when it owns the proposal, else the account that does, e.g. a linked
        // account. Compared without the GovKit address utils, which are client-only, so the util stays server-safe.
        const isDaoProposal =
            dao != null &&
            proposal.network === dao.network &&
            proposal.daoAddress.toLowerCase() === dao.address.toLowerCase();
        const account = isDaoProposal
            ? dao
            : { network: proposal.network, address: proposal.daoAddress };
        return workspaceUrlUtils.getDaoAccountUrl(
            route,
            account,
            `proposals/${slug.toUpperCase()}`,
        );
    };

    /** Links to the publisher from a proposal row. */
    getPublisherUrl = (
        route: DaoRoute,
        proposal: IProposal,
        dao: IDao,
        memberAddress: string,
    ): string | undefined =>
        workspaceUrlUtils.getMemberUrl(
            route,
            { network: proposal.network, address: proposal.daoAddress },
            memberAddress,
            { legacyAccount: dao },
        );
    getProposalsUrl = (route: DaoRoute, dao?: IDao) =>
        workspaceUrlUtils.getDaoSectionUrl(route, 'proposals', dao);

    getCreateProposalUrl = (
        route: DaoRoute,
        account: Pick<IDao, 'network' | 'address'> & Partial<Pick<IDao, 'ens'>>,
        pluginAddress: string,
        returnToQuery: WorkspaceUrlQuery,
    ) =>
        workspaceUrlUtils.getDaoAccountUrl(
            route,
            account,
            `create/${pluginAddress}/proposal`,
            returnToQuery,
        );

    getPublishedProposalUrl = (
        route: DaoRoute,
        dao: IDao | undefined,
        plugin: Pick<IDaoPlugin, 'daoAddress'>,
        slug: string | undefined,
        fallbackUrl: string | undefined,
    ) => {
        if (dao == null || (!slug && route.kind === 'workspace')) {
            return fallbackUrl;
        }
        const account =
            plugin.daoAddress && daoUtils.isLinkedAccountPlugin(plugin, dao)
                ? { network: dao.network, address: plugin.daoAddress }
                : dao;
        const path = slug ? `proposals/${slug.toUpperCase()}` : 'proposals';
        return workspaceUrlUtils.getDaoAccountUrl(route, account, path);
    };
}

export const proposalUrlUtils = new ProposalUrlUtils();
