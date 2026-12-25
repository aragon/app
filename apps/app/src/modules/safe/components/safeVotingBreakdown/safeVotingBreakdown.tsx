'use client';

import {
    formatterUtils,
    NumberFormat,
    ProposalVoting,
    ProposalVotingTab,
    StateSkeletonBar,
    Tabs,
    useGukModulesContext,
} from '@aragon/gov-ui-kit';
import type { ReactNode } from 'react';

/** Props for the shared, SPP-independent Safe approval breakdown. */
export interface ISafeVotingBreakdownProps {
    /** Number of confirmations on the transaction being displayed. */
    approvalsAmount: number;
    /** Confirmations required by that transaction. */
    minApprovals: number;
    /** Number of current Safe owners. */
    membersCount?: number;
    /** Whether the transaction has been executed. */
    isExecuted?: boolean;
    /** Whether the Safe is reporting a veto rather than an approval. */
    isVeto?: boolean;
    /** Actions and status displayed below the breakdown. */
    children?: ReactNode;
}

/**
 * Confirmation progress shared by the SPP Safe body and native Safe transactions.
 *
 * Unexecuted confirmations stay neutral even when threshold is reached: reaching the threshold
 * makes a Safe transaction executable, not a settled governance result.
 */
export const SafeVotingBreakdown: React.FC<ISafeVotingBreakdownProps> = (
    props,
) => {
    const {
        approvalsAmount,
        children,
        isExecuted = false,
        isVeto = false,
        membersCount,
        minApprovals,
    } = props;
    const { copy } = useGukModulesContext();

    if (membersCount == null || membersCount <= 0) {
        return (
            <Tabs.Content value={ProposalVotingTab.BREAKDOWN}>
                <div className="rounded-surface border border-surface-secondary bg-surface-primary p-inset-surface shadow-raised">
                    <div className="flex flex-col gap-related--fixed-8">
                        <StateSkeletonBar size="lg" width="40%" />
                        <StateSkeletonBar size="lg" width="70%" />
                    </div>
                </div>
                {children}
            </Tabs.Content>
        );
    }

    if (isExecuted) {
        return (
            <ProposalVoting.BreakdownMultisig
                approvalsAmount={approvalsAmount}
                isVeto={isVeto}
                membersCount={membersCount}
                minApprovals={minApprovals}
            >
                {children}
            </ProposalVoting.BreakdownMultisig>
        );
    }

    const formattedMembersCount = formatterUtils.formatNumber(membersCount, {
        format: NumberFormat.GENERIC_SHORT,
    })!;

    return (
        <Tabs.Content value={ProposalVotingTab.BREAKDOWN}>
            <ProposalVoting.Progress.Container>
                <ProposalVoting.Progress.Item
                    description={{
                        value: formatterUtils.formatNumber(approvalsAmount, {
                            format: NumberFormat.GENERIC_SHORT,
                        }),
                        text: copy.proposalVotingBreakdownMultisig.description(
                            formattedMembersCount,
                        ),
                    }}
                    name={
                        copy.proposalVotingBreakdownMultisig[
                            isVeto ? 'nameVeto' : 'name'
                        ]
                    }
                    showStatus={approvalsAmount < minApprovals}
                    thresholdIndicator={(minApprovals / membersCount) * 100}
                    value={(approvalsAmount / membersCount) * 100}
                    variant="neutral"
                />
            </ProposalVoting.Progress.Container>
            {children}
        </Tabs.Content>
    );
};
