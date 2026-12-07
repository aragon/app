import { QueryClient } from '@tanstack/react-query';
// biome-ignore lint/style/noRestrictedImports: server component cannot use the gov-ui-kit client shim; called with { strict: false } below.
import { getAddress, isAddress } from 'viem';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import { daoOverridesOptions } from '@/shared/api/cmsService';
import { daoService } from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import { RedirectToUrl } from '@/shared/components/redirectToUrl';
import type { DaoRoute } from '@/shared/hooks/useDaoRoute';
import { PluginType } from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import { daoVisibilityUtils } from '@/shared/utils/daoVisibilityUtils';
import { memberOptions } from '../../api/governanceService';
import type { IDaoMemberPageParams } from '../../types';
import { DaoMemberDetailsPageClient } from './daoMemberDetailsPageClient';

export interface IDaoMemberDetailsPageProps {
    /**
     * DAO member page parameters.
     */
    params: Promise<IDaoMemberPageParams>;
    /**
     * Search parameters of the page. `members` names the body plugin to read the membership under, defaulting to the
     * first visible body of the DAO: either its tab ID (`daoUtils.getPluginTabId`) or its plain address, matched
     * case-insensitively.
     *
     * Membership is plugin-scoped, so the body decides which voting power and token balance the page reports. The
     * `/dao/…` links carry it on the URL (`daoUtils.withMemberTab`); the workspace route passes the body it resolved
     * the same way, so the page does not report a body the member is not in.
     */
    searchParams?: Promise<Record<string, string | string[] | undefined>>;
    /**
     * Route of the page, a workspace route when the page runs inside a workspace. A server page cannot read the route
     * of the client, so the workspace page passes it.
     */
    route?: DaoRoute;
}

/**
 * Inside a workspace (`route` a workspace route) the fallbacks stay in it: the invalid-address error and the missing-body
 * redirect lead to the members of the scope, and a non-checksummed address redirects to the workspace member page,
 * the body carried as `vote` as the workspace member links carry it.
 */
export const DaoMemberDetailsPage: React.FC<
    IDaoMemberDetailsPageProps
> = async (props) => {
    const { params, searchParams, route = { kind: 'dao' } } = props;
    const pageParams = await params;
    const { address: rawAddress, addressOrEns, network } = pageParams;
    const { members } = (await searchParams) ?? {};
    const bodyPluginId = Array.isArray(members) ? members[0] : members;

    if (!isAddress(rawAddress, { strict: false })) {
        const errorNamespace = 'app.governance.daoMemberDetailsPage.error';
        const actionLink =
            route.kind === 'workspace'
                ? workspaceUrlUtils.getSectionUrl('members', route)
                : `/dao/${network}/${addressOrEns}/members`;

        return (
            <Page.Error
                actionLink={actionLink}
                error={{ name: 'InvalidAddress', message: rawAddress }}
                errorNamespace={errorNamespace}
            />
        );
    }

    const address = getAddress(rawAddress);

    if (address !== rawAddress) {
        const canonicalUrl = workspaceUrlUtils.getMemberUrl(
            route,
            { network, address: addressOrEns },
            address,
            undefined,
            bodyPluginId,
        )!;
        return <RedirectToUrl url={canonicalUrl} />;
    }

    const daoId = await daoUtils.resolveDaoId({ addressOrEns, network });
    const dao = await daoService.getDao({ urlParams: { id: daoId } });

    const queryClient = new QueryClient();

    const daoOverrides = await queryClient.fetchQuery(daoOverridesOptions());
    const daoOverride = daoOverrides[daoId];

    const allBodyPlugins =
        daoUtils.getDaoPlugins(dao, {
            type: PluginType.BODY,
            includeSubPlugins: true,
            includeLinkedAccounts: true,
        }) ?? [];
    const visibleBodyPlugins = daoVisibilityUtils.filterHiddenPlugins(
        allBodyPlugins,
        daoOverride,
    );

    const requestedId = bodyPluginId?.toLowerCase();

    // Falls back to the first body rather than failing on an invalid value like hidden body
    const bodyPlugin =
        visibleBodyPlugins.find(
            (plugin) =>
                daoUtils.getPluginTabId(plugin, dao.address).toLowerCase() ===
                    requestedId || plugin.address.toLowerCase() === requestedId,
        ) ?? visibleBodyPlugins[0];

    if (bodyPlugin == null) {
        const membersUrl =
            route.kind === 'workspace'
                ? workspaceUrlUtils.getSectionUrl('members', route)
                : daoUtils.getDaoUrl(dao, 'members')!;
        return <RedirectToUrl url={membersUrl} />;
    }

    // A body need not carry settings at all (a Safe has none), so this stays optional.
    const token = (
        bodyPlugin.settings as unknown as Record<string, unknown> | undefined
    )?.token;
    const tokenInfo = token as { address: string; network: string } | undefined;
    const memberDaoId = daoUtils.resolvePluginDaoId(daoId, bodyPlugin, dao);

    const memberUrlParams = { address };
    const memberQueryParams = {
        daoId: memberDaoId,
        pluginAddress: bodyPlugin.address,
        tokenAddress: tokenInfo?.address,
        network: tokenInfo?.network,
    };
    const memberParams = {
        urlParams: memberUrlParams,
        queryParams: memberQueryParams,
    };

    await queryClient
        .fetchQuery(memberOptions(memberParams))
        .catch(() => undefined);

    return (
        <Page.Container queryClient={queryClient}>
            <DaoMemberDetailsPageClient
                address={address}
                daoId={daoId}
                memberDaoId={memberDaoId}
                memberSourceId={daoUtils.getPluginTabId(
                    bodyPlugin,
                    dao.address,
                )}
                network={tokenInfo?.network}
                pluginAddress={bodyPlugin.address}
                tokenAddress={tokenInfo?.address}
            />
        </Page.Container>
    );
};
