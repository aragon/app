'use client';

import {
    DataListContainer,
    DataListPagination,
    DataListRoot,
    VoteDataListItem,
    type VoteIndicator,
    VoteProposalDataListItem,
} from '@aragon/gov-ui-kit';
import { formatUnits } from 'viem';
import type { IGetVoteListParams } from '@/modules/governance/api/governanceService';
import type { IVoteListProps } from '@/modules/governance/components/voteList';
import { VoteProposalListItem } from '@/modules/governance/components/voteList';
import { useVoteListData } from '@/modules/governance/hooks/useVoteListData';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import { useDao } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { type ITokenVote, VoteOption } from '../../types';

export interface ITokenVoteListProps extends IVoteListProps {
    /**
     * Parameters to use for fetching votes.
     */
    initialParams: IGetVoteListParams;
}

const voteOptionToIndicator: Record<VoteOption, VoteIndicator> = {
    [VoteOption.ABSTAIN]: 'abstain',
    [VoteOption.NO]: 'no',
    [VoteOption.YES]: 'yes',
};

export const TokenVoteList: React.FC<ITokenVoteListProps> = (props) => {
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
    } = useVoteListData<ITokenVote>(initialParams);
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
            entityLabel={t('app.plugins.token.tokenVoteList.entity')}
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
                    const voteIndicator =
                        voteOptionToIndicator[vote.voteOption];

                    // A fully overridden vote has no vote option anymore (set to none) and its whole voting power
                    // is reclaimed by the delegators, skip rendering it.
                    if (voteIndicator == null) {
                        return null;
                    }

                    const voteIndicatorDescription =
                        voteIndicator !== 'abstain'
                            ? t(
                                  `app.plugins.token.tokenVoteList.description.${isVeto ? 'veto' : 'approve'}`,
                              )
                            : undefined;

                    return initialParams.queryParams.includeInfo === true ? (
                        <VoteProposalListItem
                            daoId={daoId}
                            key={vote.transactionHash}
                            vote={vote}
                            voteIndicator={voteIndicator}
                        />
                    ) : (
                        <TokenVoteItem
                            href={getVoterHref(vote.member.address)}
                            isVeto={isVeto}
                            key={vote.transactionHash}
                            vote={vote}
                            voteIndicator={voteIndicator}
                            voteIndicatorDescription={voteIndicatorDescription}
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
const TokenVoteItem: React.FC<{
    vote: ITokenVote;
    href?: string;
    voteIndicator: VoteIndicator;
    voteIndicatorDescription?: string;
    isVeto?: boolean;
}> = (props) => {
    const { vote, href, voteIndicator, voteIndicatorDescription, isVeto } =
        props;

    return (
        <VoteDataListItem.Structure
            href={href}
            isVeto={isVeto}
            tokenSymbol={vote.token.symbol}
            voteIndicator={voteIndicator}
            voteIndicatorDescription={voteIndicatorDescription}
            voter={{
                address: vote.member.address,
            }}
            votingPower={formatUnits(
                BigInt(vote.votingPower),
                vote.token.decimals,
            )}
        />
    );
};
