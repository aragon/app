'use client';

import {
    Button,
    formatterUtils,
    IconType,
    NumberFormat,
} from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useWizardReturnToQuery } from '@/modules/application/hooks/useWizardReturnTo';
import { GovernanceSlotId } from '@/modules/governance/constants/moduleSlots';
import { useDaoProposalsCount } from '@/modules/governance/hooks/useDaoProposalsCount';
import { usePermissionCheckGuard } from '@/modules/governance/hooks/usePermissionCheckGuard';
import { proposalUrlUtils } from '@/modules/governance/utils/proposalUrlUtils';
import { PluginInterfaceType } from '@/shared/api/daoService';
import { Container } from '@/shared/components/container';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoPlugins } from '@/shared/hooks/useDaoPlugins';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import type { IDaoPageHeaderProps } from '@/shared/utils/daoUtils';
import AragonDemoHeader from '../../assets/aragonDemoPoliciesHeader.jpg';
import { AragonDemoPoliciesPageHeaderStat } from './aragonDemoPoliciesPageHeaderStat';

export interface IAragonDemoPoliciesPageHeaderProps
    extends IDaoPageHeaderProps {}

export const AragonDemoPoliciesPageHeader: React.FC<
    IAragonDemoPoliciesPageHeaderProps
> = (props) => {
    const { dao, className, ...otherProps } = props;

    const router = useRouter();
    const route = useDaoRoute();
    const returnToQuery = useWizardReturnToQuery();
    const { t } = useTranslations();

    const { name: title, description, id: daoId, metrics } = dao;

    const proposalsCreated = useDaoProposalsCount({ daoId });

    const daoTvl = formatterUtils.formatNumber(metrics.tvlUSD, {
        format: NumberFormat.FIAT_TOTAL_SHORT,
    });

    const stats = [
        {
            value: proposalsCreated,
            label: t('app.daos.aragonDemo.aragonDemoPageHeader.stat.proposals'),
        },
        {
            value: daoTvl,
            label: t('app.daos.aragonDemo.aragonDemoPageHeader.stat.treasury'),
            suffix: 'USD',
        },
    ];

    const plugin = useDaoPlugins({
        daoId,
        interfaceType: PluginInterfaceType.MULTISIG,
    })![0];

    // The wizard of the workspace account inside a workspace, returning to this page, the DAO one otherwise.
    const createProposalUrl = proposalUrlUtils.getCreateProposalUrl(
        route,
        dao,
        plugin.meta.address,
        returnToQuery,
    );

    const { check: createProposalGuard, result: canCreateProposal } =
        usePermissionCheckGuard({
            permissionNamespace: 'proposal',
            slotId: GovernanceSlotId.GOVERNANCE_PERMISSION_CHECK_PROPOSAL_CREATION,
            onSuccess: () => router.push(createProposalUrl),
            plugin: plugin.meta,
            daoId,
        });

    const handleCtaClick = () =>
        canCreateProposal
            ? router.push(createProposalUrl)
            : createProposalGuard();

    return (
        <header
            className={classNames(
                'relative flex h-fit flex-col items-center justify-center md:h-[400px]',
                className,
            )}
            {...otherProps}
        >
            <Image
                alt="Aragon Demo Header"
                className="absolute top-0 left-0 -z-10 size-full object-cover"
                src={AragonDemoHeader}
            />
            <Container className="flex w-full flex-col gap-x-section gap-y-section-stepped pt-10 pb-4 md:py-16">
                <div className="flex flex-col gap-y-related--8-12">
                    <h1 className="type-display text-neutral-0">{title}</h1>
                    <p className="max-w-screen-md type-body--demo-header text-neutral-0">
                        {description}
                    </p>
                </div>
                <div className="flex w-full flex-col-reverse gap-section md:flex-row md:items-center md:justify-between">
                    <Button
                        className="w-full md:max-w-fit"
                        iconLeft={IconType.PLUS}
                        onClick={handleCtaClick}
                    >
                        {t('app.daos.aragonDemo.aragonDemoPageHeader.cta')}
                    </Button>
                    <div className="flex flex-row gap-section-wide--40-48">
                        {stats.map((stat) => (
                            <AragonDemoPoliciesPageHeaderStat
                                key={stat.label}
                                {...stat}
                            />
                        ))}
                    </div>
                </div>
            </Container>
        </header>
    );
};
