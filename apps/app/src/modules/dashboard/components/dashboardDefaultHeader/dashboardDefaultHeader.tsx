import { addressName, formatterUtils, NumberFormat } from '@aragon/gov-ui-kit';
import { useDaoProposalsCount } from '@/modules/governance/hooks/useDaoProposalsCount';
import type { IDao } from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';

export interface IDashboardDefaultHeaderProps {
    /**
     * DAO to display in the header.
     */
    dao: IDao;
}

export const DashboardDefaultHeader: React.FC<IDashboardDefaultHeaderProps> = (
    props,
) => {
    const { dao } = props;

    const { t } = useTranslations();

    const proposalsCreated = useDaoProposalsCount({ daoId: dao.id });

    const membersCount = formatterUtils.formatNumber(dao.metrics.members, {
        format: NumberFormat.GENERIC_SHORT,
    });

    const daoTvl = formatterUtils.formatNumber(dao.metrics.tvlUSD, {
        format: NumberFormat.FIAT_TOTAL_SHORT,
    });

    const stats = [
        {
            value: proposalsCreated,
            label: t('app.dashboard.dashboardDefaultHeader.stat.proposals'),
        },
        {
            value: membersCount,
            label: t('app.dashboard.dashboardDefaultHeader.stat.members'),
        },
        {
            value: daoTvl,
            label: t('app.dashboard.dashboardDefaultHeader.stat.treasury'),
            suffix: 'USD',
        },
    ];

    return (
        <Page.Header
            description={dao.description ?? undefined}
            reserveAvatarSpace={true}
            stats={stats}
            title={dao.address}
            titleName={addressName(dao.name?.trim(), 'osx')}
        />
    );
};
