'use client';

import {
    Button,
    IconType,
    type IDataListContainerState,
} from '@aragon/gov-ui-kit';
import { useState } from 'react';
import { AssetList } from '@/modules/finance/components/assetList';
import { FinanceDialogId } from '@/modules/finance/constants/financeDialogId';
import type { IDepositDialogParams } from '@/modules/finance/dialogs/depositDialog';
import {
    DaoMemberList,
    featuredDelegatesTabId,
} from '@/modules/governance/components/daoMemberList';
import { DaoProposalList } from '@/modules/governance/components/daoProposalList';
import { useCreateProposalAction } from '@/modules/governance/hooks/useCreateProposalAction';
import { daoMembersPageFilterParam } from '@/modules/governance/pages/daoMembersPage';
import { daoProposalsPageFilterParam } from '@/modules/governance/pages/daoProposalsPage';
import { FeaturedDelegatesList } from '@/plugins/tokenPlugin/components/featuredDelegatesList';
import { useFeaturedDelegatesPlugin } from '@/plugins/tokenPlugin/hooks/useFeaturedDelegatesPlugin';
import type { IFeaturedDelegates } from '@/shared/api/cmsService';
import type { IDao } from '@/shared/api/daoService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoPluginFilterUrlParam } from '@/shared/hooks/useDaoPluginFilterUrlParam';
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
    const { open } = useDialogContext();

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

    const daoUrl = daoUtils.getDaoUrl(dao)!;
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
    const membersPageUrl = `${daoUrl}/members?${daoMembersPageFilterParam}=${membersTabParam}`;
    const proposalsPageUrl = `${daoUrl}/proposals?${daoProposalsPageFilterParam}=${proposalsPlugin?.uniqueId ?? ''}`;

    const membersTitle = featuredDelegatesInfo.hasFeaturedDelegates
        ? t('app.dashboard.daoDashboardPage.main.featuredDelegates.title')
        : t('app.dashboard.daoDashboardPage.main.members.title');

    const hasProposals = proposalsCount != null && proposalsCount > 0;
    const hasAssets = assetsCount != null && assetsCount > 0;

    const proposalAction = {
        label: t('app.dashboard.daoDashboardPage.main.proposals.action'),
        iconLeft: IconType.PLUS,
        ...createProposalAction,
    };

    const handleDeposit = () => {
        const params: IDepositDialogParams = {
            network: dao.network,
            address: dao.address,
            name: daoUtils.getDaoDisplayName(dao),
            avatar: ipfsUtils.cidToSrc(dao.avatar),
        };
        open(FinanceDialogId.DEPOSIT, { params });
    };

    const depositAction = {
        label: t('app.dashboard.daoDashboardPage.main.assets.action'),
        iconLeft: IconType.DEPOSIT,
        onClick: handleDeposit,
    };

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

    const assetsEmptyState: IDataListContainerState = {
        heading: t(
            'app.dashboard.daoDashboardPage.main.assets.emptyState.heading',
        ),
        description: t(
            'app.dashboard.daoDashboardPage.main.assets.emptyState.description',
        ),
        objectIllustration: { object: 'WALLET' },
        isStacked: false,
        secondaryButton: depositAction,
    };

    const renderViewAllButton = (href: string) => (
        <Button
            className="self-start"
            href={href}
            iconRight={IconType.CHEVRON_RIGHT}
            size="md"
            variant="tertiary"
        >
            {t('app.dashboard.daoDashboardPage.main.viewAll')}
        </Button>
    );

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
                        {hasProposals && renderViewAllButton(proposalsPageUrl)}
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
                    {hasAssets && renderViewAllButton(`${daoUrl}/assets`)}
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
                            {renderViewAllButton(membersPageUrl)}
                        </>
                    ) : (
                        <DaoMemberList.Container
                            hidePagination={true}
                            initialParams={memberListParams}
                            onValueChange={setMembersPlugin}
                            value={membersPlugin}
                        >
                            {renderViewAllButton(membersPageUrl)}
                        </DaoMemberList.Container>
                    )}
                </Page.MainSection>
            )}
        </>
    );
};
