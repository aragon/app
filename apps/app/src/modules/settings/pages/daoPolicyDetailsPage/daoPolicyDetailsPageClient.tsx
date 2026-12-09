'use client';

import {
    AddressOutput,
    AvatarIcon,
    addressName,
    Card,
    ChainEntityType,
    DataList,
    DefinitionList,
    IconType,
} from '@aragon/gov-ui-kit';
import { useWorkspaceAccountBreadcrumb } from '@/modules/workspace/hooks/useWorkspaceAccountBreadcrumb';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import {
    type IDaoPolicy,
    type Network,
    PolicyStrategyType,
    useDao,
    useDaoPolicies,
} from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { DaoPluginInfoMetadata } from '../../components/daoPluginInfo/daoPluginInfoMetadata';
import { DaoPolicyDetailsInfo } from '../../components/daoPolicyDetailsInfo';
import { daoPolicyDetailsClientUtils } from './daoPolicyDetailsClientUtils';

export interface IDaoPolicyDetailsPageClientProps {
    /**
     * Address of the policy.
     */
    address: string;
    /**
     * ID of the DAO.
     */
    daoId: string;
}

export const DaoPolicyDetailsPageClient: React.FC<
    IDaoPolicyDetailsPageClientProps
> = (props) => {
    const { address, daoId } = props;

    const { t } = useTranslations();
    const route = useDaoRoute();

    const daoUrlParams = { id: daoId };
    const { data: dao } = useDao({ urlParams: daoUrlParams });

    const { buildEntityUrl } = useDaoChain({ network: dao?.network });

    const { data: policies = [] } = useDaoPolicies(
        {
            urlParams: {
                network: dao?.network as Network,
                daoAddress: dao?.address as string,
            },
        },
        { enabled: dao != null },
    );

    const policy = policies.find(
        (p) => p.address.toLowerCase() === address.toLowerCase(),
    );

    const accountBreadcrumb = useWorkspaceAccountBreadcrumb({ dao });

    if (!policy || !dao) {
        return null;
    }

    const policyName = daoPolicyDetailsClientUtils.getPolicyName(policy, t);
    const policyKey = policy.policyKey?.toUpperCase();

    const pageBreadcrumbs = [
        ...(accountBreadcrumb == null ? [] : [accountBreadcrumb]),
        {
            href: workspaceUrlUtils.getDaoAccountUrl(route, dao, 'settings'),
            label: t(
                'app.settings.daoPolicyDetailsPage.header.breadcrumb.settings',
            ),
        },
        { label: policyKey ?? policyName },
    ];

    const isMultiDispatch =
        policy.strategy.type === PolicyStrategyType.MULTI_DISPATCH;
    const subRouters = policy.strategy.subRouters ?? [];

    // Find sub-router policies
    const subRouterPolicies = subRouters
        .map((routerAddress) =>
            policies.find(
                (p) => p.address.toLowerCase() === routerAddress.toLowerCase(),
            ),
        )
        .filter((p): p is IDaoPolicy => p != null);

    const policySettings = daoPolicyDetailsClientUtils.getPolicySettingsForCard(
        {
            policy,
            dao,
            t,
        },
    );

    const getAddressLink = (addressValue: string) =>
        buildEntityUrl({
            type: ChainEntityType.ADDRESS,
            id: addressValue,
        });

    return (
        <>
            <Page.Header
                breadcrumbs={pageBreadcrumbs}
                description={policy.description}
                title={policyName}
            />
            <Page.Content>
                <Page.Main>
                    <Page.MainSection
                        title={t(
                            'app.settings.daoPolicyDetailsPage.section.policySettings',
                        )}
                    >
                        <Card className="px-inset-surface-wide py-inset-surface-flat">
                            <DefinitionList.Container>
                                {policySettings.map((setting) => (
                                    <DefinitionList.Item
                                        description={setting.description}
                                        key={setting.term}
                                        term={setting.term}
                                    >
                                        {setting.address == null ? (
                                            setting.value
                                        ) : (
                                            <AddressOutput
                                                address={setting.address}
                                                href={getAddressLink(
                                                    setting.address,
                                                )}
                                                // Only the source row names its address: the DAO's own name.
                                                name={
                                                    setting.value ===
                                                    setting.address
                                                        ? undefined
                                                        : addressName(
                                                              setting.value,
                                                              'osx',
                                                          )
                                                }
                                            />
                                        )}
                                    </DefinitionList.Item>
                                ))}
                            </DefinitionList.Container>
                        </Card>
                        {isMultiDispatch && subRouterPolicies.length > 0 && (
                            <DataList.Root entityLabel="sub-routers">
                                <DataList.Container>
                                    {subRouterPolicies.map(
                                        (subPolicy, index) => (
                                            <SubRouterCard
                                                dao={dao}
                                                index={index + 1}
                                                key={subPolicy.address}
                                                policy={subPolicy}
                                                total={subRouterPolicies.length}
                                            />
                                        ),
                                    )}
                                </DataList.Container>
                            </DataList.Root>
                        )}
                    </Page.MainSection>
                </Page.Main>
                <Page.Aside>
                    <Page.AsideCard
                        title={t(
                            'app.settings.daoPolicyDetailsPage.section.details',
                        )}
                    >
                        <DaoPolicyDetailsInfo dao={dao} policy={policy} />
                    </Page.AsideCard>
                    {policy.links && policy.links.length > 0 && (
                        <Page.AsideCard
                            title={t(
                                'app.settings.daoPolicyDetailsPage.section.resources',
                            )}
                        >
                            <DaoPluginInfoMetadata links={policy.links} />
                        </Page.AsideCard>
                    )}
                </Page.Aside>
            </Page.Content>
        </>
    );
};

interface ISubRouterCardProps {
    policy: IDaoPolicy;
    index: number;
    total: number;
    dao: ReturnType<typeof useDao>['data'];
}

const SubRouterCard: React.FC<ISubRouterCardProps> = (props) => {
    const { policy, index, total, dao } = props;

    const { t } = useTranslations();
    const route = useDaoRoute();
    const policyName = daoPolicyDetailsClientUtils.getPolicyName(policy, t);
    const policyKey = policy.policyKey?.toUpperCase();

    const href = workspaceUrlUtils.getDaoAccountUrl(
        route,
        dao,
        `settings/automations/${policy.address}`,
    );

    return (
        <DataList.Item
            className="px-inset-item py-inset-item--12-16"
            href={href}
            target="_blank"
        >
            <div className="flex w-full items-center justify-between">
                <div className="flex items-baseline gap-related--fixed-8">
                    <span className="type-title-item--framework-leading text-surface-primary">
                        {policyName}
                    </span>
                    {policyKey && (
                        <span className="type-supporting--framework-leading-large text-surface-secondary">
                            {policyKey}
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-group">
                    <span className="type-supporting--framework-leading text-surface-secondary">
                        {index} of {total}
                    </span>
                    <AvatarIcon
                        icon={IconType.LINK_EXTERNAL}
                        size="sm"
                        variant="primary"
                    />
                </div>
            </div>
        </DataList.Item>
    );
};
