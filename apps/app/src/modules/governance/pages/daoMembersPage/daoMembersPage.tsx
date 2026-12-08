import { QueryClient } from '@tanstack/react-query';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import { cmsService, daoOverridesOptions } from '@/shared/api/cmsService';
import { daoOptions } from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import { RedirectToUrl } from '@/shared/components/redirectToUrl';
import type { DaoRoute } from '@/shared/hooks/useDaoRoute';
import { type IDaoPageParams, PluginType } from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import { daoVisibilityUtils } from '@/shared/utils/daoVisibilityUtils';
import { networkUtils } from '@/shared/utils/networkUtils';
import { notFoundUtils } from '@/shared/utils/notFoundUtils';
import {
    buildTokenVotingMembershipParams,
    isTokenMemberListPlugin,
    memberListOptions,
} from '../../api/governanceService';
import { tokenVotingMembershipOptionsServer } from '../../api/tokenVotingMembershipService/queries/useTokenVotingMembership/useTokenVotingMembership.server';
import { DaoMembersPageClient } from './daoMembersPageClient';

export interface IDaoMembersPageProps {
    /**
     * DAO page parameters.
     */
    params: Promise<IDaoPageParams>;
    /**
     * Whether to show body plugin filters in "dropdown" variant.
     */
    showFiltersAsDropdown?: boolean;
    /**
     * Route of the page, a workspace route when the page is the members of a workspace account. A server page cannot
     * read the route of the client, so the workspace page passes it.
     */
    route?: DaoRoute;
}

export const daoMembersCount = 18;

/**
 * TODO: the rows of `DaoMemberListDefault` still link to `daoUtils.getDaoUrl(dao, 'members/{address}')`, so a reader
 * who reached this page through `WorkspaceAccountMembersPage` is dropped out of the workspace by opening a member.
 * The workspace member URL also carries the body differently (`vote` and `proposals` rather than `members`, see
 * `WorkspaceMemberListDefault`). The no-visible-body redirect below and the fallbacks of `DaoMemberDetailsPage`
 * already stay in the workspace through `route`.
 */

export const DaoMembersPage: React.FC<IDaoMembersPageProps> = async (props) => {
    const { params, showFiltersAsDropdown, route = { kind: 'dao' } } = props;
    const daoPageParams = await params;

    if (!networkUtils.isValidNetwork(daoPageParams.network)) {
        // invalid network handled in DAO layout
        return null;
    }

    const queryClient = new QueryClient();

    // Bots constantly probe DAO URLs with unknown or malformed addresses — render the
    // 404 page for those instead of failing the request.
    const daoId = await notFoundUtils.fetchOrNotFound(() =>
        daoUtils.resolveDaoId(daoPageParams),
    );
    const daoUrlParams = { id: daoId };
    // Only the DAO read is addressed by the URL, so only it maps a rejected identifier onto the
    // 404 page. The CMS reads answer "what does the CMS say about DAOs", not "does this DAO
    // exist" — folding them in would turn a content hiccup into a not-found page.
    const [dao, [daoOverrides, featuredDelegates]] = await Promise.all([
        notFoundUtils.fetchOrNotFound(() =>
            queryClient.fetchQuery(daoOptions({ urlParams: daoUrlParams })),
        ),
        Promise.all([
            queryClient.fetchQuery(daoOverridesOptions()),
            cmsService.getFeaturedDelegates(),
        ]),
    ]);

    const daoOverride = daoOverrides[daoId];

    const allBodyPlugins =
        daoUtils.getDaoPlugins(dao, {
            type: PluginType.BODY,
            includeSubPlugins: true,
            includeLinkedAccounts: true,
        }) ?? [];

    const plugins = daoVisibilityUtils.filterHiddenPlugins(
        allBodyPlugins,
        daoOverride,
    );

    if (!plugins.length) {
        const dashboardUrl =
            route.kind === 'workspace'
                ? workspaceUrlUtils.getSectionUrl('overview', route)
                : daoUtils.getDaoUrl(dao, 'dashboard')!;
        return <RedirectToUrl url={dashboardUrl} />;
    }

    const bodyPlugin = plugins[0];
    const memberListQueryParams = {
        daoId,
        pluginAddress: bodyPlugin.address,
        pageSize: daoMembersCount,
    };
    const memberListParams = { queryParams: memberListQueryParams };

    // Token-voting and lock-to-vote lists consume the token-voting membership
    // query, which the BFF serves from the aragon-domain or the legacy
    // backend. Every other plugin uses the generic member list.
    if (isTokenMemberListPlugin(bodyPlugin)) {
        await queryClient.prefetchInfiniteQuery(
            tokenVotingMembershipOptionsServer(
                buildTokenVotingMembershipParams(
                    memberListParams,
                    bodyPlugin,
                    dao,
                ),
            ),
        );
    } else {
        await queryClient.prefetchInfiniteQuery(
            memberListOptions({ queryParams: memberListQueryParams }),
        );
    }

    return (
        <Page.Container queryClient={queryClient}>
            <Page.Content>
                <DaoMembersPageClient
                    featuredDelegates={featuredDelegates}
                    initialParams={memberListParams}
                    showFiltersAsDropdown={showFiltersAsDropdown}
                />
            </Page.Content>
        </Page.Container>
    );
};
