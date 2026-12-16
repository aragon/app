'use client';

import { ProposalDataListItem } from '@aragon/gov-ui-kit';
import type { IDaoProposalListDefaultItemProps } from '@/modules/governance/components/daoProposalList';
import { ProposalMetadataAlert } from '@/modules/governance/components/proposalMetadataAlert';
import { proposalUrlUtils } from '@/modules/governance/utils/proposalUrlUtils';
import { sppProposalUtils } from '@/plugins/sppPlugin/utils/sppProposalUtils';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import type { ISppProposal } from '../../types';
import { sppStageUtils } from '../../utils/sppStageUtils';

export interface ISppProposalListItemProps
    extends IDaoProposalListDefaultItemProps<ISppProposal> {}

export const SppProposalListItem: React.FC<ISppProposalListItemProps> = (
    props,
) => {
    const { proposal, dao, proposalSlug, tag } = props;
    const { id, summary, stageIndex, settings, executed, creator } = proposal;

    const { t } = useTranslations();

    const currentStage = sppProposalUtils.getCurrentStage(proposal);

    const proposalDate = executed.blockTimestamp
        ? executed.blockTimestamp * 1000
        : sppStageUtils.getStageEndDate(proposal, currentStage)?.toMillis();

    const proposalStatus = sppProposalUtils.getProposalStatus(proposal);

    const defaultStageName = t('app.plugins.spp.sppProposalListItem.stage', {
        stageIndex: stageIndex + 1,
    });
    const statusContext =
        settings.stages.length > 1
            ? (currentStage.name ?? defaultStageName)
            : undefined;

    const route = useDaoRoute();
    const proposalLink = proposalUrlUtils.getProposalUrl(
        route,
        proposal,
        dao,
        proposalSlug,
    );
    const publisherLink = proposalUrlUtils.getPublisherUrl(
        route,
        proposal,
        dao,
        creator.address,
    );

    return (
        <ProposalDataListItem.Structure
            className="min-w-0"
            date={proposalDate}
            href={proposalLink}
            id={proposalSlug}
            key={id}
            publisher={{
                address: creator.address,
                link: publisherLink,
            }}
            status={proposalStatus}
            statusContext={statusContext}
            summary={summary}
            tag={tag}
            title={proposal.title}
        >
            <ProposalMetadataAlert proposal={proposal} />
        </ProposalDataListItem.Structure>
    );
};
