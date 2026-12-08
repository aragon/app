'use client';

import { IconType, type IDataListContainerState } from '@aragon/gov-ui-kit';
import { useState } from 'react';
import { AssetList } from '@/modules/finance/components/assetList';
import { useDepositAction } from '@/modules/finance/hooks/useDepositAction';
import {
    DaoMemberList,
    featuredDelegatesTabId,
} from '@/modules/governance/components/daoMemberList';
import { DaoProposalList } from '@/modules/governance/components/daoProposalList';
import { useCreateProposalAction } from '@/modules/governance/hooks/useCreateProposalAction';
import { daoMembersPageFilterParam } from '@/modules/governance/pages/daoMembersPage';
import { daoProposalsPageFilterParam } from '@/modules/governance/pages/daoProposalsPage';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import { FeaturedDelegatesList } from '@/plugins/tokenPlugin/components/featuredDelegatesList';
import { useFeaturedDelegatesPlugin } from '@/plugins/tokenPlugin/hooks/useFeaturedDelegatesPlugin';
import type { IFeaturedDelegates } from '@/shared/api/cmsService';
import type { IDao } from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoPluginFilterUrlParam } from '@/shared/hooks/useDaoPluginFilterUrlParam';
import { pluginGroupFilter } from '@/shared/hooks/useDaoPlugins';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { PluginType } from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import {
    daoDashboardPageMembersFilterParam,
    daoDashboardPageProposalsFilterParam,
} from '../../pages/daoDashboardPage';

const dashboardProposalsCount = 3;
const dashboardMembersCount = 6;
const dashboardAssetsCount = 3;

export interface IDashboardOnboardedProps {
    /**
     * The DAO data.
     */
    dao: IDao;
    /**
     * Featured delegates config from CMS.
     */
    featuredDelegates: IFeaturedDelegates[];
}

/**
 * Sections of the dashboard of an onboarded DAO: the latest proposals, the assets and the members. The action of a
 * section (create a proposal, deposit) sits in the empty state of its list, and next to its title once the list has
 * content.
 */
export const DashboardOnboarded: React.FC<IDashboardOnboardedProps> = (
    props,
) => {
    const { dao, featuredDelegates } = props;

    const { t } = useTranslations();
    const route = useDaoRoute();

    const [proposalsCount, setProposalsCount] = useState<number>();
    const [assetsCount, setAssetsCount] = useState<number>();

    const featuredDelegatesInfo = useFeaturedDelegatesPlugin({
        daoId: dao.id,
        featuredDelegates,
    });

    const { activePlugin: membersPlugin, setActivePlugin: setMembersPlugin } =
        useDaoPluginFilterUrlParam({
            daoId: dao.id,
            type: PluginType.BODY,
            includeSubPlugins: true,
            includeLinkedAccounts: true,
            visibleOnly: true,
            name: daoDashboardPageMembersFilterParam,
            // Don't pollute the URL with a plugin address when featured delegates are shown.
            enableUrlUpdate: !featuredDelegatesInfo.hasFeaturedDelegates,
        });

    const {
        activePlugin: proposalsPlugin,
        setActivePlugin: setProposalsPlugin,
        plugins: proposalsPlugins,
    } = useDaoPluginFilterUrlParam({
        daoId: dao.id,
        type: PluginType.PROCESS,
        includeGroupFilter: true,
        includeLinkedAccounts: true,
        visibleOnly: true,
        name: daoDashboardPageProposalsFilterParam,
    });

    const createProposalAction = useCreateProposalAction({
        daoId: dao.id,
        activePlugin: proposalsPlugin,
        plugins: proposalsPlugins,
    });

    const hasSupportedPlugins = daoUtils.hasSupportedPlugins(dao);

    const proposalListParams = {
        queryParams: {
            daoId: dao.id,
            pageSize: dashboardProposalsCount,
            sort: 'blockTimestamp',
            isSubProposal: false,
        },
    };
    const memberListParams = {
        queryParams: { daoId: dao.id, pageSize: dashboardMembersCount },
    };
    const assetListParams = {
        queryParams: { daoId: dao.id, pageSize: dashboardAssetsCount },
    };

    const membersTabParam = featuredDelegatesInfo.hasFeaturedDelegates
        ? featuredDelegatesTabId
        : (membersPlugin?.uniqueId ?? '');
    // The workspace proposals page names its process tabs with the network, and has no tab for the group filter.
    const workspaceProposalsTabId =
        proposalsPlugin == null || proposalsPlugin.id === pluginGroupFilter.id
            ? undefined
            : workspaceUrlUtils.getProposalTabId(
                  dao.network,
                  proposalsPlugin.meta,
              );
    const proposalsTabId =
        route.kind === 'workspace'
            ? workspaceProposalsTabId
            : proposalsPlugin?.uniqueId;

    // Inside a workspace the lists are the sections of the workspace, scoped to this DAO by the carried selection.
    const membersPageUrl = workspaceUrlUtils.getDaoSectionUrl(
        route,
        'members',
        dao,
        { [daoMembersPageFilterParam]: membersTabParam || undefined },
    )!;
    const proposalsPageUrl = workspaceUrlUtils.getDaoSectionUrl(
        route,
        'proposals',
        dao,
        { [daoProposalsPageFilterParam]: proposalsTabId },
    )!;
    const assetsPageUrl = workspaceUrlUtils.getDaoSectionUrl(
        route,
        'assets',
        dao,
    )!;

    const membersTitle = featuredDelegatesInfo.hasFeaturedDelegates
        ? t('app.dashboard.daoDashboardPage.main.featuredDelegates.title')
        : t('app.dashboard.daoDashboardPage.main.members.title');

    const hasProposals = proposalsCount != null && proposalsCount > 0;
    const hasAssets = assetsCount != null && assetsCount > 0;

    const proposalAction = {
        iconLeft: IconType.PLUS,
        ...createProposalAction,
    };

    const { action: depositAction, emptyState: assetsEmptyState } =
        useDepositAction({
            network: dao.network,
            address: dao.address,
            name: daoUtils.getDaoDisplayName(dao),
            avatar: ipfsUtils.cidToSrc(dao.avatar),
        });

    const proposalsEmptyState: IDataListContainerState = {
        heading: t(
            'app.dashboard.daoDashboardPage.main.proposals.emptyState.heading',
        ),
        description: t(
            'app.dashboard.daoDashboardPage.main.proposals.emptyState.description',
        ),
        objectIllustration: { object: 'MAGNIFYING_GLASS' },
        isStacked: false,
        secondaryButton: proposalAction,
    };

    return (
        <>
            {hasSupportedPlugins && (
                <Page.MainSection
                    action={
                        hasProposals
                            ? { ...proposalAction, variant: 'secondary' }
                            : undefined
                    }
                    title={t(
                        'app.dashboard.daoDashboardPage.main.proposals.title',
                    )}
                >
                    <DaoProposalList
                        emptyState={proposalsEmptyState}
                        hidePagination={true}
                        initialParams={proposalListParams}
                        onItemsCountChange={setProposalsCount}
                        onValueChange={setProposalsPlugin}
                        value={proposalsPlugin}
                    >
                        {hasProposals && (
                            <Page.ViewAllLink href={proposalsPageUrl} />
                        )}
                    </DaoProposalList>
                </Page.MainSection>
            )}
            <Page.MainSection
                action={
                    hasAssets
                        ? { ...depositAction, variant: 'secondary' }
                        : undefined
                }
                title={t('app.dashboard.daoDashboardPage.main.assets.title')}
            >
                <AssetList.Default
                    emptyState={assetsEmptyState}
                    hidePagination={true}
                    initialParams={assetListParams}
                    onItemsCountChange={setAssetsCount}
                >
                    {hasAssets && <Page.ViewAllLink href={assetsPageUrl} />}
                </AssetList.Default>
            </Page.MainSection>
            {hasSupportedPlugins && (
                <Page.MainSection title={membersTitle}>
                    {featuredDelegatesInfo.hasFeaturedDelegates ? (
                        <>
                            <FeaturedDelegatesList
                                addresses={
                                    featuredDelegatesInfo
                                        .featuredDelegatesConfig.delegates
                                }
                                daoId={dao.id}
                                plugin={
                                    featuredDelegatesInfo.featuredDelegatesPlugin
                                }
                            />
                            <Page.ViewAllLink href={membersPageUrl} />
                        </>
                    ) : (
                        <DaoMemberList.Container
                            hidePagination={true}
                            initialParams={memberListParams}
                            onValueChange={setMembersPlugin}
                            value={membersPlugin}
                        >
                            <Page.ViewAllLink href={membersPageUrl} />
                        </DaoMemberList.Container>
                    )}
                </Page.MainSection>
            )}
        </>
    );
};
