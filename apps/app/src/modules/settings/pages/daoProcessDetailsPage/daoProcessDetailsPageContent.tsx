'use client';

import {
    AddressOutput,
    Card,
    ChainEntityType,
    DateFormat,
    formatterUtils,
} from '@aragon/gov-ui-kit';
import { useEffect } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import type { ICreateDaoFormData } from '@/modules/createDao/components/createDaoForm';
import {
    GovernanceBodyField,
    GovernanceStagesField,
    GovernanceType,
} from '@/modules/createDao/components/createProcessForm';
import { PermissionsDefinitionList } from '@/modules/governance/components/permissionsDefinitionList';
import { GovernanceSlotId } from '@/modules/governance/constants/moduleSlots';
import { useProposalListData } from '@/modules/governance/hooks/useProposalListData';
import type {
    IPermissionCheckGuardParams,
    IPermissionCheckGuardResult,
} from '@/modules/governance/types';
import { useWorkspaceAccountBreadcrumb } from '@/modules/workspace/hooks/useWorkspaceAccountBreadcrumb';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import type { IDao, IDaoPlugin } from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import { proposalCreationEligibilityAnchor } from '@/shared/components/processDataListItem';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { useIsMounted } from '@/shared/hooks/useIsMounted';
import { useSlotSingleFunction } from '@/shared/hooks/useSlotSingleFunction';
import { DaoProcessAllowedActions } from '../../components/daoProccessAllowedActions';
import { DaoProcessDetailsInfo } from '../../components/daoProcessDetailsInfo';
import { daoProcessDetailsClientUtils } from './daoProcessDetailsClientUtils';

export interface IDaoProcessDetailsPageContentProps {
    /**
     * Slug of the process.
     */
    slug: string;
    /**
     * ID of the DAO.
     */
    daoId: string;
    /**
     * DAO the process belongs to.
     */
    dao: IDao;
    /**
     * Plugin of the process.
     */
    plugin: IDaoPlugin;
}

/**
 * Content of the process details page. Mounted by `DaoProcessDetailsPageClient` once the DAO and the plugin are
 * loaded, so the form is created with the plugin's values: `useForm` reads its default values on mount only.
 */
export const DaoProcessDetailsPageContent: React.FC<
    IDaoProcessDetailsPageContentProps
> = (props) => {
    const { slug, daoId, dao, plugin } = props;

    const { t } = useTranslations();
    const route = useDaoRoute();
    const accountBreadcrumb = useWorkspaceAccountBreadcrumb({ dao });

    const pluginFormData = daoProcessDetailsClientUtils.pluginToProcessFormData(
        plugin,
        dao.plugins,
    );

    const formMethods = useForm<ICreateDaoFormData>({
        defaultValues: pluginFormData,
    });

    const { proposalList, itemsCount } = useProposalListData({
        queryParams: { daoId, pluginAddress: plugin.address },
    });

    const pageBreadcrumbs = [
        ...(accountBreadcrumb == null ? [] : [accountBreadcrumb]),
        {
            href: workspaceUrlUtils.getDaoAccountUrl(route, dao, 'settings'),
            label: t(
                'app.settings.daoProcessDetailsPage.header.breadcrumb.settings',
            ),
        },
        { label: slug.toUpperCase() },
    ];

    const parsedLatestActivity =
        proposalList?.[0]?.blockTimestamp != null
            ? proposalList[0].blockTimestamp * 1000
            : undefined;
    const formattedLatestActivity = formatterUtils.formatDate(
        parsedLatestActivity,
        { format: DateFormat.RELATIVE },
    );

    const [value, unit] = formattedLatestActivity?.split(' ') ?? [
        undefined,
        undefined,
    ];
    const suffixLabel = t(
        'app.settings.daoProcessDetailsPage.header.stats.latestActivityUnit',
        { unit },
    );

    const stats = [
        {
            label: t(
                'app.settings.daoProcessDetailsPage.header.stats.proposals',
            ),
            value: itemsCount ?? '-',
        },
        {
            label: t(
                'app.settings.daoProcessDetailsPage.header.stats.lastProposal',
            ),
            value: value ?? '-',
            suffix: unit ? suffixLabel : undefined,
        },
    ];

    // Track client-side mounting to avoid hydration mismatch.
    // Plugin registry is only available on client, so slot function returns
    // different results on server (undefined -> fallback) vs client (actual result).
    const isMounted = useIsMounted();

    const slotResult = useSlotSingleFunction<
        IPermissionCheckGuardParams,
        IPermissionCheckGuardResult
    >({
        slotId: GovernanceSlotId.GOVERNANCE_PERMISSION_CHECK_PROPOSAL_CREATION,
        pluginId: plugin.interfaceType,
        params: { plugin, daoId, useConnectedUserInfo: false },
    });

    // Use fallback on server and first client render to ensure hydration match.
    // After mount, use actual slot result if available.
    const fallback = {
        hasPermission: true,
        isLoading: false,
        settings: [],
        isRestricted: true,
    };
    const { isLoading, settings, isRestricted } = isMounted
        ? (slotResult ?? fallback)
        : fallback;

    const hasProposalCreationEligibility =
        settings != null && settings.length > 0;

    useEffect(() => {
        if (
            !hasProposalCreationEligibility ||
            window.location.hash !== `#${proposalCreationEligibilityAnchor}`
        ) {
            return;
        }

        document
            .getElementById(proposalCreationEligibilityAnchor)
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, [hasProposalCreationEligibility]);

    // Only processes limited by an execute selector condition name the contract authorizing their actions.
    const { conditionAddress } = plugin;
    const { buildEntityUrl } = useDaoChain({ network: dao.network });
    const actionsDescription = conditionAddress != null && (
        <>
            {t(
                'app.settings.daoProcessDetailsPage.section.actionsAuthorizedBy',
            )}{' '}
            <AddressOutput
                address={conditionAddress}
                href={buildEntityUrl({
                    type: ChainEntityType.ADDRESS,
                    id: conditionAddress,
                })}
            />
            .
        </>
    );

    return (
        <>
            <Page.Header
                breadcrumbs={pageBreadcrumbs}
                description={plugin.description}
                stats={stats}
                title={plugin.name}
            />
            <Page.Content>
                <Page.Main>
                    <Page.MainSection
                        title={t(
                            'app.settings.daoProcessDetailsPage.section.governanceProcess',
                        )}
                    >
                        <FormProvider {...formMethods}>
                            {pluginFormData.governanceType ===
                            GovernanceType.BASIC ? (
                                <GovernanceBodyField
                                    body={pluginFormData.body}
                                    daoId={daoId}
                                    fieldName="body"
                                    readOnly={true}
                                />
                            ) : (
                                <GovernanceStagesField
                                    daoId={daoId}
                                    readOnly={true}
                                />
                            )}
                        </FormProvider>
                    </Page.MainSection>
                    {hasProposalCreationEligibility && (
                        <Page.MainSection
                            id={proposalCreationEligibilityAnchor}
                            title={t(
                                'app.settings.daoProcessDetailsPage.section.creationEligibility',
                            )}
                        >
                            <Card>
                                <PermissionsDefinitionList
                                    className="px-inset-surface-wide py-inset-surface-flat"
                                    isLoading={isLoading}
                                    isRestricted={isRestricted}
                                    settings={settings}
                                />
                            </Card>
                        </Page.MainSection>
                    )}
                    <Page.MainSection
                        description={actionsDescription}
                        title={t(
                            'app.settings.daoProcessDetailsPage.section.actions',
                        )}
                    >
                        <DaoProcessAllowedActions
                            network={dao.network}
                            plugin={plugin}
                        />
                    </Page.MainSection>
                </Page.Main>
                <Page.Aside>
                    <Page.AsideCard
                        title={t(
                            'app.settings.daoProcessDetailsPage.section.details',
                        )}
                    >
                        <DaoProcessDetailsInfo dao={dao} plugin={plugin} />
                    </Page.AsideCard>
                </Page.Aside>
            </Page.Content>
        </>
    );
};
