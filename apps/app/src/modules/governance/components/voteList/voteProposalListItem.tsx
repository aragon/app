import {
    type VoteIndicator,
    VoteProposalDataListItem,
} from '@aragon/gov-ui-kit';
import type { IVote } from '@/modules/governance/api/governanceService';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import { useDao } from '@/shared/api/daoService';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { proposalUrlUtils } from '../../utils/proposalUrlUtils';
import { proposalUtils } from '../../utils/proposalUtils';

export interface IVoteProposalListItemProps {
    /**
     * Relevant vote data.
     */
    vote: IVote;
    /**
     * Vote option.
     */
    voteIndicator: VoteIndicator;
    /**
     * ID of the DAO related to the votes.
     */
    daoId: string;
}

export const VoteProposalListItem: React.FC<IVoteProposalListItemProps> = (
    props,
) => {
    const { vote, daoId, voteIndicator } = props;

    const proposal = vote.parentProposal ?? vote.proposal!;

    const { data: dao } = useDao({ urlParams: { id: daoId } });
    const route = useDaoRoute();
    const slug = proposalUtils.getProposalSlug(proposal, dao);

    if (slug == null) {
        return null;
    }

    // A vote on a proposal links where the proposal lives: its DAO, or the account that owns it, e.g. a linked
    // account. A parent proposal carries no DAO of its own: it belongs to the DAO of the list, as on the DAO pages.
    const getParentProposalUrl = () =>
        dao == null
            ? undefined
            : workspaceUrlUtils.getDaoAccountUrl(
                  route,
                  dao,
                  `proposals/${slug}`,
              );
    const proposalHref =
        vote.parentProposal == null && vote.proposal != null
            ? proposalUrlUtils.getProposalUrl(route, vote.proposal, dao, slug)
            : getParentProposalUrl();

    return (
        <VoteProposalDataListItem.Structure
            date={vote.blockTimestamp * 1000}
            href={proposalHref}
            key={vote.transactionHash}
            proposalId={slug}
            proposalTitle={proposal.title}
            voteIndicator={voteIndicator}
        />
    );
};
