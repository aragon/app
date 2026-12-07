'use client';

import {
    AddressOutput,
    Button,
    ChainEntityType,
    DateFormat,
    DefinitionList,
    formatterUtils,
    IconType,
} from '@aragon/gov-ui-kit';
import {
    type IWorkspaceUrlParams,
    workspaceUrlUtils,
} from '@/modules/workspace/utils/workspaceUrlUtils';
import type { IFeaturedDelegates } from '@/shared/api/cmsService';
import {
    type Network,
    PluginInterfaceType,
    useDao,
} from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import { PluginSingleComponent } from '@/shared/components/pluginSingleComponent';
import { ResourceLink } from '@/shared/components/resourceLink';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useAdminStatus } from '@/shared/hooks/useAdminStatus';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { useDaoPlugins } from '@/shared/hooks/useDaoPlugins';
import { useIsMounted } from '@/shared/hooks/useIsMounted';
import { PluginType } from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import { DashboardDefaultHeader } from '../../components/dashboardDefaultHeader';
import { DashboardOnboarded } from '../../components/dashboardOnboarded';
import { DashboardOnboarding } from '../../components/dashboardOnboarding';
import { TelegramSubscriptionCard } from '../../components/telegramSubscriptionCard';
import { DashboardDaoSlotId } from '../../constants/moduleDaoSlots';

export interface IDaoDashboardPageClientProps {
    /**
     * ID of the DAO.
     */
    daoId: string;
    /**
     * Featured delegates config from CMS.
     */
    featuredDelegates: IFeaturedDelegates[];
    /**
     * Workspace selection of the page, set when the dashboard is the overview of a workspace account.
     */
    workspaceParams?: IWorkspaceUrlParams;
}

export const daoDashboardPageMembersFilterParam = 'members';
export const daoDashboardPageProposalsFilterParam = 'proposals';

export const DaoDashboardPageClient: React.FC<IDaoDashboardPageClientProps> = (
    props,
) => {
    const { daoId, featuredDelegates, workspaceParams } = props;

    const { t } = useTranslations();

    const { data: dao } = useDao({ urlParams: { id: daoId } });

    const { buildEntityUrl, networkDefinition } = useDaoChain({
        network: dao?.network,
    });

    const { adminPlugin } = useAdminStatus({
        daoId,
        network: dao?.network as Network,
    });

    const processPlugins =
        useDaoPlugins({ daoId, type: PluginType.PROCESS, visibleOnly: true }) ??
        [];

    // Dates are formatted in the viewer's timezone while the server renders in UTC —
    // render them only after mount to avoid a hydration mismatch.
    const isMounted = useIsMounted();

    if (dao == null) {
        return null;
    }

    const nonAdminProcessPlugins = processPlugins.filter(
        (plugin) => plugin.meta.interfaceType !== PluginInterfaceType.ADMIN,
    );

    const isOnboarding =
        adminPlugin != null && nonAdminProcessPlugins.length === 0;

    const daoEns = daoUtils.getDaoEns(dao);

    const daoLaunchedAt = isMounted
        ? formatterUtils.formatDate(dao.blockTimestamp * 1000, {
              format: DateFormat.YEAR_MONTH,
          })
        : '-';

    const daoAddressLink = buildEntityUrl({
        type: ChainEntityType.ADDRESS,
        id: dao.address,
    });
    const daoCreationLink = buildEntityUrl({
        type: ChainEntityType.TRANSACTION,
        id: dao.transactionHash,
    });

    const permissionsUrl =
        workspaceParams == null
            ? daoUtils.getDaoUrl(dao, 'permissions')
            : workspaceUrlUtils.getAccountUrl(
                  dao,
                  'permissions',
                  workspaceParams,
              );

    return (
        <>
            {!isOnboarding && (
                <PluginSingleComponent
                    dao={dao}
                    Fallback={DashboardDefaultHeader}
                    pluginId={dao.id}
                    slotId={DashboardDaoSlotId.DASHBOARD_DAO_HEADER}
                />
            )}
            <Page.Content>
                <Page.Main>
                    {isOnboarding ? (
                        <DashboardOnboarding
                            dao={dao}
                            workspaceParams={workspaceParams}
                        />
                    ) : (
                        <DashboardOnboarded
                            dao={dao}
                            featuredDelegates={featuredDelegates}
                            workspaceParams={workspaceParams}
                        />
                    )}
                </Page.Main>
                <Page.Aside>
                    <Page.AsideCard
                        title={t(
                            'app.dashboard.daoDashboardPage.aside.details.title',
                        )}
                    >
                        <DefinitionList.Container>
                            <DefinitionList.Item
                                term={t(
                                    'app.dashboard.daoDashboardPage.aside.details.chain',
                                )}
                            >
                                <p className="text-surface-secondary">
                                    {networkDefinition?.name}
                                </p>
                            </DefinitionList.Item>
                            <DefinitionList.Item
                                term={t(
                                    'app.dashboard.daoDashboardPage.aside.details.address',
                                )}
                            >
                                <AddressOutput
                                    address={dao.address}
                                    href={daoAddressLink}
                                />
                            </DefinitionList.Item>
                            {daoEns != null && (
                                <DefinitionList.Item
                                    term={t(
                                        'app.dashboard.daoDashboardPage.aside.details.ens',
                                    )}
                                >
                                    <AddressOutput
                                        address={dao.address}
                                        href={daoAddressLink}
                                        name={daoEns}
                                    />
                                </DefinitionList.Item>
                            )}
                            <DefinitionList.Item
                                link={{ href: daoCreationLink }}
                                term={t(
                                    'app.dashboard.daoDashboardPage.aside.details.launched',
                                )}
                            >
                                {daoLaunchedAt}
                            </DefinitionList.Item>
                        </DefinitionList.Container>
                        <Button
                            className="w-full"
                            href={permissionsUrl}
                            iconRight={IconType.CHEVRON_RIGHT}
                            size="md"
                            variant="tertiary"
                        >
                            {t(
                                'app.dashboard.daoDashboardPage.aside.details.permissions',
                            )}
                        </Button>
                    </Page.AsideCard>
                    {dao.links.length > 0 && (
                        <Page.AsideCard
                            title={t(
                                'app.dashboard.daoDashboardPage.aside.links',
                            )}
                        >
                            {dao.links.map(({ url, name }) => (
                                <ResourceLink
                                    isExternal={true}
                                    key={url}
                                    name={name}
                                    url={url}
                                />
                            ))}
                        </Page.AsideCard>
                    )}
                    <TelegramSubscriptionCard daoId={dao.id} />
                </Page.Aside>
            </Page.Content>
        </>
    );
};
