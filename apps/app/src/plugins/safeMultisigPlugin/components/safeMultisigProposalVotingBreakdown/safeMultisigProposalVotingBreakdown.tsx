'use client';

import type { ReactNode } from 'react';
import { SafeVotingBreakdown } from '@/modules/safe/components/safeVotingBreakdown';
import type { ISppProposal, ISppStage } from '@/plugins/sppPlugin/types';
import { useSafeMultisigBodyState } from '../../hooks/useSafeMultisigBodyState';

/** Confirmation progress for a Safe acting as a staged proposal body. */
export interface ISafeMultisigProposalVotingBreakdownProps {
    /** Staged proposal containing the Safe body's decision. */
    proposal: ISppProposal;
    /** Address of the Safe body. */
    body: string;
    /** Stage whose report is displayed. */
    stage: ISppStage;
    /** Whether the body reports a veto rather than an approval. */
    isVeto?: boolean;
    /** Actions and stage status displayed below the breakdown. */
    children?: ReactNode;
}

/**
 * SPP adapter for the shared Safe approval breakdown.
 *
 * The adapter owns SPP reads; the rendered terminal stays independent from SPP data so native Safe
 * transactions can use the exact same presentation.
 */
export const SafeMultisigProposalVotingBreakdown: React.FC<
    ISafeMultisigProposalVotingBreakdownProps
> = (props) => {
    const { proposal, body, stage, isVeto, children } = props;
    const {
        safeInfo,
        approvalsAmount,
        minApprovals,
        membersCount,
        settledReport,
    } = useSafeMultisigBodyState({
        network: proposal.network,
        address: body,
        proposal,
        stage,
    });

    return (
        <SafeVotingBreakdown
            approvalsAmount={
                settledReport?.transaction.confirmations.length ??
                approvalsAmount
            }
            isExecuted={settledReport != null}
            isVeto={isVeto}
            membersCount={safeInfo == null ? undefined : membersCount}
            minApprovals={
                settledReport?.transaction.confirmationsRequired ?? minApprovals
            }
        >
            {children}
        </SafeVotingBreakdown>
    );
};
