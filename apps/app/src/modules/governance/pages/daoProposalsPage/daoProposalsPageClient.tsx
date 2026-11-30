'use client';

import { TelegramSubscriptionCard } from '@/modules/dashboard/components/telegramSubscriptionCard';
import { DaoPluginInfo } from '@/modules/settings/components/daoPluginInfo';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import { useDao } from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoPluginFilterUrlParam } from '@/shared/hooks/useDaoPluginFilterUrlParam';
import { pluginGroupFilter } from '@/shared/hooks/useDaoPlugins';
import { PluginType } from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import { errorUtils } from '@/shared/utils/errorUtils';
import type { IGetProposalListParams } from '../../api/governanceService';
import { DaoProposalList } from '../../components/daoProposalList';
import { ProposalListStats } from '../../components/proposalListStats';
import { useCreateProposalAction } from '../../hooks/useCreateProposalAction';

export interface IDaoProposalsPageClientProps {
    /**
     * Initial parameters to use to fetch the DAO proposal list.
     */
    initialParams: IGetProposalListParams;
}

export const daoProposalsPageFilterParam = 'proposals';

export const DaoProposalsPageClient: React.FC<IDaoProposalsPageClientProps> = (
    props,
) => {
    const { initialParams } = props;
    const { daoId } = initialParams.queryParams;

    const { t } = useTranslations();

    const { data: dao } = useDao({ urlParams: { id: daoId } });
    const { activePlugin, setActivePlugin, plugins } =
        useDaoPluginFilterUrlParam({
            daoId,
            type: PluginType.PROCESS,
            includeGroupFilter: true,
            includeLinkedAccounts: true,
            visibleOnly: true,
            name: daoProposalsPageFilterParam,
        });

    const createProposalAction = useCreateProposalAction({
        daoId,
        activePlugin,
        plugins,
    });

    // No process to list proposals for: every plugin of the DAO is one the app cannot govern
    // with (see isSupportedPlugin) or is hidden through the CMS. The DAO layout dehydrates the
    // DAO into this tree, so the list is already resolved on the first render and this is a
    // stable state, not a loading gap: render the not-found state instead of crashing the page.
    if (activePlugin == null) {
        const noProcessError = new AragonBackendServiceError(
            AragonBackendServiceError.pluginNotFoundCode,
            `DaoProposalsPageClient: no process plugin to display for DAO ${daoId}`,
            404,
        );

        return (
            <Page.Error
                actionLink={daoUtils.getDaoUrl(dao, 'dashboard')}
                error={errorUtils.serialize(noProcessError)}
                errorNamespace="app.governance.daoProposalsPage.error"
            />
        );
    }

    const allProposalsSelected =
        activePlugin.uniqueId === pluginGroupFilter.uniqueId;
    // Not every plugin the backend returns carries a slug.
    const activePluginSlug = activePlugin.meta.slug?.toUpperCase();
    const asideCardTitle = allProposalsSelected
        ? t('app.governance.daoProposalsPage.aside.stats')
        : activePluginSlug != null
          ? `${activePlugin.label} (${activePluginSlug})`
          : activePlugin.label;

    return (
        <>
            <Page.Main
                action={{
                    label: t('app.governance.daoProposalsPage.main.action'),
                    ...createProposalAction,
                }}
                title={t('app.governance.daoProposalsPage.main.title')}
            >
                <DaoProposalList
                    initialParams={initialParams}
                    onValueChange={setActivePlugin}
                    value={activePlugin}
                />
            </Page.Main>
            <Page.Aside>
                <Page.AsideCard title={asideCardTitle}>
                    {allProposalsSelected && (
                        <ProposalListStats
                            dao={dao!}
                            initialParams={initialParams}
                        />
                    )}
                    {!allProposalsSelected && (
                        <DaoPluginInfo
                            daoId={daoId}
                            plugin={activePlugin.meta}
                            type={PluginType.PROCESS}
                        />
                    )}
                </Page.AsideCard>
                <TelegramSubscriptionCard daoId={daoId} />
            </Page.Aside>
        </>
    );
};
