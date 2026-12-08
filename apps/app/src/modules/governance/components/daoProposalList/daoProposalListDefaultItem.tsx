import { ProposalDataListItem, type ProposalStatus } from '@aragon/gov-ui-kit';
import type { IProposal } from '@/modules/governance/api/governanceService';
import type { IDao } from '@/shared/api/daoService';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { useSlotSingleFunction } from '@/shared/hooks/useSlotSingleFunction';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import { useUserVote } from '../../hooks/useUserVote';
import { proposalUrlUtils } from '../../utils/proposalUrlUtils';
import { ProposalMetadataAlert } from '../proposalMetadataAlert';

export interface IDaoProposalListDefaultItemProps<
    TProposal extends IProposal = IProposal,
> {
    /**
     * DAO related to the proposal
     */
    dao: IDao;
    /**
     * Proposal to display.
     */
    proposal: TProposal;
    /**
     * Slug of the proposal. Undefined when the proposal's plugin cannot be
     * resolved on the DAO (uninstalled or unsupported plugin), in which case the
     * item renders without a link.
     */
    proposalSlug?: string;
    /**
     * Optional tag displayed on the item. Unused on the DAO pages, where every
     * proposal belongs to the same DAO; the workspace proposal list uses it to
     * name the DAO a row comes from.
     */
    tag?: string;
}

export const DaoProposalListDefaultItem: React.FC<
    IDaoProposalListDefaultItemProps
> = (props) => {
    const { proposal, dao, proposalSlug, tag } = props;

    const {
        id,
        summary,
        executed,
        endDate,
        creator,
        pluginInterfaceType: pluginId,
    } = proposal;

    const userVote = useUserVote({ proposal, network: dao.network });

    const slotId = GovernanceSlotId.GOVERNANCE_PROCESS_PROPOSAL_STATUS;
    const proposalStatus = useSlotSingleFunction<IProposal, ProposalStatus>({
        params: proposal,
        slotId,
        pluginId,
    })!;

    const proposalDate = (executed.blockTimestamp ?? endDate) * 1000;
    const processedEndDate = proposalDate === 0 ? undefined : proposalDate;

    const route = useDaoRoute();
    const proposalHref = proposalUrlUtils.getProposalUrl(
        route,
        proposal,
        dao,
        proposalSlug,
    );

    const publisherHref = proposalUrlUtils.getPublisherUrl(
        route,
        proposal,
        dao,
        creator.address,
    );

    return (
        <ProposalDataListItem.Structure
            className="min-w-0"
            date={processedEndDate}
            href={proposalHref}
            id={proposalSlug}
            key={id}
            // No name: the list item names the publisher through the address book (ENS included).
            publisher={{ address: creator.address, link: publisherHref }}
            status={proposalStatus}
            summary={summary}
            tag={tag}
            title={proposal.title}
            voted={userVote != null}
        >
            <ProposalMetadataAlert proposal={proposal} />
        </ProposalDataListItem.Structure>
    );
};
