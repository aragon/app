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
import { useDao } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { daoUtils } from '@/shared/utils/daoUtils';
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
    const { initialParams, daoId, isVeto, workspaceParams } = props;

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
                            workspaceParams={workspaceParams}
                        />
                    ) : (
                        <TokenVoteItem
                            dao={dao}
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
    dao: ReturnType<typeof useDao>['data'];
    voteIndicator: VoteIndicator;
    voteIndicatorDescription?: string;
    isVeto?: boolean;
}> = (props) => {
    const { vote, dao, voteIndicator, voteIndicatorDescription, isVeto } =
        props;

    return (
        <VoteDataListItem.Structure
            href={daoUtils.getDaoUrl(dao, `members/${vote.member.address}`)}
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
