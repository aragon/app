'use client';

import {
    Button,
    DateFormat,
    formatterUtils,
    IconType,
} from '@aragon/gov-ui-kit';
import {
    type IWorkspaceUrlParams,
    workspaceUrlUtils,
} from '@/modules/workspace/utils/workspaceUrlUtils';
import type { IDao } from '@/shared/api/daoService';
import { StatCard } from '@/shared/components/statCard';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoPlugins } from '@/shared/hooks/useDaoPlugins';
import { useIsMounted } from '@/shared/hooks/useIsMounted';
import { PluginType } from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import type { IGetProposalListParams } from '../../api/governanceService';
import { useProposalListData } from '../../hooks/useProposalListData';

export interface IProposalListStatsProps {
    /**
     * The DAO for which the proposal list statistics are being displayed.
     */
    dao: IDao;
    /**
     * Initial parameters to use to fetch the DAO proposal list.
     */
    initialParams: IGetProposalListParams;
    /**
     * Workspace selection of the page, set when the stats are rendered inside a workspace: the settings button then
     * leads to the settings of the workspace account instead of the DAO page.
     */
    workspaceParams?: IWorkspaceUrlParams;
}

export const ProposalListStats: React.FC<IProposalListStatsProps> = (props) => {
    const { dao, initialParams, workspaceParams } = props;

    const daoId = dao.id;

    const { t } = useTranslations();

    const { proposalList, itemsCount } = useProposalListData(initialParams);

    const executedParams = {
        ...initialParams,
        queryParams: { ...initialParams.queryParams, isExecuted: true },
    };
    const { itemsCount: executedCount } = useProposalListData(executedParams);

    const plugins = useDaoPlugins({
        daoId,
        type: PluginType.PROCESS,
        includeLinkedAccounts: true,
        visibleOnly: true,
    });
    const buttonUrl =
        workspaceParams == null
            ? daoUtils.getDaoUrl(dao, 'settings#governance')
            : `${workspaceUrlUtils.getAccountUrl(dao, 'settings', workspaceParams)}#governance`;

    // Relative time is computed against "now" (and the viewer's timezone), so the server
    // and client render different text — format only after mount to avoid a hydration
    // mismatch; the stat shows the same placeholder as the loading state until then.
    const isMounted = useIsMounted();

    const latestProposalDate =
        proposalList != null && proposalList.length > 0
            ? proposalList[0].blockTimestamp * 1000
            : undefined;
    const formattedProposalDate = isMounted
        ? formatterUtils.formatDate(latestProposalDate, {
              format: DateFormat.RELATIVE,
          })
        : undefined;

    const [proposalDateValue, proposalDateUnit] = formattedProposalDate?.split(
        ' ',
    ) ?? [undefined, undefined];
    const proposalDateSuffix = t(
        'app.governance.proposalListStats.recentUnit',
        { unit: proposalDateUnit },
    );

    const stats = [
        {
            label: t('app.governance.proposalListStats.total'),
            value: itemsCount ?? '-',
        },
        {
            label: t('app.governance.proposalListStats.types'),
            value: plugins?.length ?? '-',
        },
        {
            label: t('app.governance.proposalListStats.executed'),
            value: executedCount ?? '-',
        },
        {
            label: t('app.governance.proposalListStats.mostRecent'),
            value: proposalDateValue ?? '-',
            suffix: proposalDateUnit ? proposalDateSuffix : undefined,
        },
    ];

    return (
        <div className="flex w-full flex-col gap-y-group-stepped">
            <div className="grid w-full grid-cols-2 gap-related">
                {stats.map((stat) => (
                    <StatCard
                        key={stat.label}
                        label={stat.label}
                        suffix={stat.suffix}
                        value={stat.value}
                    />
                ))}
            </div>
            <Button
                href={buttonUrl}
                iconRight={IconType.CHEVRON_RIGHT}
                size="md"
                variant="tertiary"
            >
                {t('app.governance.proposalListStats.button')}
            </Button>
        </div>
    );
};
