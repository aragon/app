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
import { useDao } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { daoUtils } from '@/shared/utils/daoUtils';
import type { IMultisigVote } from '../../types';

export interface IMultisigVoteListProps extends IVoteListProps {
    /**
     * Parameters to use for fetching votes.
     */
    initialParams: IGetVoteListParams;
}

export const MultisigVoteList: React.FC<IMultisigVoteListProps> = (props) => {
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
    } = useVoteListData<IMultisigVote>(initialParams);
    const { data: dao } = useDao({ urlParams: { id: daoId } });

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
                            workspaceParams={workspaceParams}
                        />
                    ) : (
                        <MultisigVoteItem
                            dao={dao}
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
    dao: ReturnType<typeof useDao>['data'];
    voteIndicator: VoteIndicator;
}> = (props) => {
    const { vote, dao, voteIndicator } = props;

    return (
        <VoteDataListItem.Structure
            href={daoUtils.getDaoUrl(dao, `members/${vote.member.address}`)}
            voteIndicator={voteIndicator}
            voter={{
                address: vote.member.address,
            }}
        />
    );
};
