import {
    type VoteIndicator,
    VoteProposalDataListItem,
} from '@aragon/gov-ui-kit';
import type { IVote } from '@/modules/governance/api/governanceService';
import {
    type IWorkspaceUrlParams,
    workspaceUrlUtils,
} from '@/modules/workspace/utils/workspaceUrlUtils';
import { useDao } from '@/shared/api/daoService';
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
    /**
     * Workspace selection of the page, set when the item is rendered inside a workspace: it then links to the
     * proposal page of the workspace account instead of the DAO page.
     */
    workspaceParams?: IWorkspaceUrlParams;
}

export const VoteProposalListItem: React.FC<IVoteProposalListItemProps> = (
    props,
) => {
    const { vote, daoId, voteIndicator, workspaceParams } = props;

    const proposal = vote.parentProposal ?? vote.proposal!;

    const { data: dao } = useDao({ urlParams: { id: daoId } });
    const slug = proposalUtils.getProposalSlug(proposal, dao);

    if (slug == null) {
        return null;
    }

    const getWorkspaceProposalUrl = (params: IWorkspaceUrlParams) => {
        // A parent proposal carries no DAO of its own: it belongs to the DAO of the list, as on the DAO pages.
        const proposalAccount =
            vote.parentProposal == null
                ? vote.proposal
                : dao && { network: dao.network, daoAddress: dao.address };

        return proposalAccount == null
            ? undefined
            : workspaceUrlUtils.getProposalUrl(proposalAccount, slug, params);
    };

    const proposalHref =
        workspaceParams == null
            ? proposalUtils.getProposalUrl(proposal, dao)
            : getWorkspaceProposalUrl(workspaceParams);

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
