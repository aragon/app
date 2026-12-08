'use client';

import {
    DataListContainer,
    DataListPagination,
    DataListRoot,
    VoteDataListItem,
    type VoteIndicator,
    VoteProposalDataListItem,
} from '@aragon/gov-ui-kit';
import type { IGetVoteListParams } from '@/modules/governance/api/governanceService';
import {
    type IVoteListProps,
    VoteProposalListItem,
} from '@/modules/governance/components/voteList';
import { useVoteListData } from '@/modules/governance/hooks/useVoteListData';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import { useDao } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import type { IMultisigVote } from '../../types';

export interface IMultisigVoteListProps extends IVoteListProps {
    /**
     * Parameters to use for fetching votes.
     */
    initialParams: IGetVoteListParams;
}

export const MultisigVoteList: React.FC<IMultisigVoteListProps> = (props) => {
    const { initialParams, daoId, isVeto } = props;

    const { t } = useTranslations();

    const {
        onLoadMore,
        state,
        pageSize,
        itemsCount,
        errorState,
        emptyState,
        voteList,
    } = useVoteListData<IMultisigVote>(initialParams);
    const { data: dao } = useDao({ urlParams: { id: daoId } });
    const route = useDaoRoute();

    // The member page of the voter, on the body the votes were cast with: the DAO page on a DAO route, the workspace
    // one inside a workspace.
    const getVoterHref = (voter: string) =>
        dao == null
            ? undefined
            : workspaceUrlUtils.getMemberUrl(
                  route,
                  dao,
                  voter,
                  dao,
                  initialParams.queryParams.pluginAddress,
              );

    return (
        <DataListRoot
            entityLabel={t('app.plugins.multisig.multisigVoteList.entity')}
            itemsCount={itemsCount}
            onLoadMore={onLoadMore}
            pageSize={pageSize}
            state={state}
        >
            <DataListContainer
                emptyState={emptyState}
                errorState={errorState}
                SkeletonElement={
                    initialParams.queryParams.includeInfo === true
                        ? VoteProposalDataListItem.Skeleton
                        : VoteDataListItem.Skeleton
                }
            >
                {voteList?.map((vote) => {
                    const votingIndicator = isVeto ? 'veto' : 'approve';

                    return initialParams.queryParams.includeInfo === true ? (
                        <VoteProposalListItem
                            daoId={daoId}
                            key={vote.transactionHash}
                            vote={vote}
                            voteIndicator={votingIndicator}
                        />
                    ) : (
                        <MultisigVoteItem
                            href={getVoterHref(vote.member.address)}
                            key={vote.transactionHash}
                            vote={vote}
                            voteIndicator={votingIndicator}
                        />
                    );
                })}
            </DataListContainer>
            <DataListPagination />
        </DataListRoot>
    );
};

/**
 * A single vote item. The kit names the voter through the address book and fetches its avatar by address.
 */
const MultisigVoteItem: React.FC<{
    vote: IMultisigVote;
    href?: string;
    voteIndicator: VoteIndicator;
}> = (props) => {
    const { vote, href, voteIndicator } = props;

    return (
        <VoteDataListItem.Structure
            href={href}
            voteIndicator={voteIndicator}
            voter={{
                address: vote.member.address,
            }}
        />
    );
};
