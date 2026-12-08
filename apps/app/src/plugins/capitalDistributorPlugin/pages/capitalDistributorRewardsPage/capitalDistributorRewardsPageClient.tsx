'use client';

import { CardEmptyState, IconType } from '@aragon/gov-ui-kit';
import { useConnectWallet } from '@/modules/application/hooks/useConnectWallet';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { useDaoOverrides } from '@/shared/api/cmsService';
import type { IDao } from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import { RedirectToUrl } from '@/shared/components/redirectToUrl';
import { ResourceLink } from '@/shared/components/resourceLink';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoPlugins } from '@/shared/hooks/useDaoPlugins';
import { daoUtils } from '@/shared/utils/daoUtils';
import type { IGetCampaignListParams } from '../../api/capitalDistributorService';
import { CapitalDistributorCampaignList } from '../../components/capitalDistributorCampaignList';
import { CapitalDistributorRewardsStats } from '../../components/capitalDistributorRewardsStats';
import { CapitalDistributorPluginPages } from '../../constants/capitalDistributorPlugin';

export interface ICapitalDistributorRewardsPageClientProps {
    /**
     * The DAO with the capital-distributor plugin installed.
     */
    dao: IDao;
    /**
     * Initial parameters for the campaign list query.
     */
    initialParams: IGetCampaignListParams;
}

export const CapitalDistributorRewardsPageClient: React.FC<
    ICapitalDistributorRewardsPageClientProps
> = (props) => {
    const { dao, initialParams } = props;

    const { address } = useWalletAccount();
    const { t } = useTranslations();
    const { connect } = useConnectWallet();

    const plugin = useDaoPlugins({
        daoId: dao.id,
        pluginAddress: initialParams.queryParams.pluginAddress,
    })![0];

    const { data: daoOverrides } = useDaoOverrides();
    const daoOverride = daoOverrides?.[dao.id];
    const isRewardsPageHidden = daoOverride?.navLinksToHide?.includes(
        CapitalDistributorPluginPages.REWARDS,
    );

    if (isRewardsPageHidden) {
        // biome-ignore lint/plugin/noLegacyDaoUrl: legacy route, migrates with the plugin pages, which have no workspace route yet
        const daoUrl = daoUtils.getDaoUrl(dao, 'dashboard')!;
        return <RedirectToUrl url={daoUrl} />;
    }

    const pluginName = daoUtils.getPluginName(plugin.meta);
    const { description, links } = plugin.meta;

    const connectAction = {
        label: t(
            'app.plugins.capitalDistributor.capitalDistributorRewardsPage.main.connect.action',
        ),
        onClick: () => connect(),
        iconLeft: IconType.BLOCKCHAIN_WALLET,
    };

    return (
        <Page.Content>
            <Page.Main
                title={t(
                    'app.plugins.capitalDistributor.capitalDistributorRewardsPage.main.title',
                )}
            >
                {!address && (
                    <CardEmptyState
                        description={t(
                            'app.plugins.capitalDistributor.capitalDistributorRewardsPage.main.connect.description',
                        )}
                        heading={t(
                            'app.plugins.capitalDistributor.capitalDistributorRewardsPage.main.connect.heading',
                        )}
                        objectIllustration={{ object: 'WALLET' }}
                        primaryButton={connectAction}
                    />
                )}
                {address && (
                    <CapitalDistributorCampaignList
                        dao={dao}
                        initialParams={initialParams}
                    />
                )}
            </Page.Main>
            <Page.Aside>
                <Page.AsideCard title={pluginName}>
                    {description && (
                        <p className="type-body--unstepped text-gray-500">
                            {description}
                        </p>
                    )}
                    {address && (
                        <CapitalDistributorRewardsStats
                            initialParams={initialParams}
                        />
                    )}
                    {links?.map(({ url, name }) => (
                        <ResourceLink
                            isExternal={true}
                            key={url}
                            name={name}
                            url={url}
                        />
                    ))}
                </Page.AsideCard>
            </Page.Aside>
        </Page.Content>
    );
};
