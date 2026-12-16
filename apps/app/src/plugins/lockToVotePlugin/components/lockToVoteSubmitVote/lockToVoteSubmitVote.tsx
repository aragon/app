'use client';

import {
    Button,
    Card,
    ChainEntityType,
    IconType,
    type VoteIndicator,
} from '@aragon/gov-ui-kit';
import { useCallback, useEffect, useState } from 'react';
import { GovernanceDialogId } from '@/modules/governance/constants/governanceDialogId';
import { GovernanceSlotId } from '@/modules/governance/constants/moduleSlots';
import type {
    IVoteDialogOption,
    IVoteDialogParams,
} from '@/modules/governance/dialogs/voteDialog';
import { usePermissionCheckGuard } from '@/modules/governance/hooks/usePermissionCheckGuard';
import { useUserVote } from '@/modules/governance/hooks/useUserVote';
import type { ISubmitVoteProps } from '@/modules/governance/types';
import { TokenVotingOptions } from '@/plugins/tokenPlugin/components/tokenSubmitVote/components/tokenVotingOptions';
import { type ITokenVote, VoteOption } from '@/plugins/tokenPlugin/types';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { useDaoPlugins } from '@/shared/hooks/useDaoPlugins';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { LockToVotePluginDialogId } from '../../constants/lockToVotePluginDialogId';
import type { ILockToVoteSubmitVoteFeedbackDialogParams } from '../../dialogs/lockToVoteSubmitVoteFeedbackDialog';
import { useLockToVoteData } from '../../hooks/useLockToVoteData';
import {
    DaoLockToVoteVotingMode,
    type ILockToVotePlugin,
    type ILockToVoteProposal,
} from '../../types';
import type { ILockToVoteOption } from '../../utils/lockToVoteTransactionUtils';

export interface ILockToVoteSubmitVoteProps
    extends ISubmitVoteProps<ILockToVoteProposal> {}

interface ILockToVoteOptionVoteDialog
    extends IVoteDialogOption,
        ILockToVoteOption {}

const voteOptionToIndicator: Record<string, VoteIndicator> = {
    [VoteOption.YES.toString()]: 'yes',
    [VoteOption.ABSTAIN.toString()]: 'abstain',
    [VoteOption.NO.toString()]: 'no',
};

export const LockToVoteSubmitVote: React.FC<ILockToVoteSubmitVoteProps> = (
    props,
) => {
    // When editing this component, take into consideration the following voting scenarios:
    // 0. User doesn't have required tokens at all - not eligible to vote.
    // 1. User has required tokens, but doesn't have any locked - no voting power, asked to lock first.
    // 2. User has some tokens locked, with more available for locking - asked to lock more with an option to skip to voting.
    // 3. User has all tokens locked - straight voting.
    // 4. Users can always update their votes, but with the following limitations:
    //    a. If the proposal is NOT in VOTE_REPLACEMENT mode, then they can only update their existing vote with more voting power - voting options are disabled.
    //    b. If the proposal is in VOTE_REPLACEMENT mode, then they can also change their vote to a different option.
    const { daoId, proposal, isVeto } = props;
    const { pluginAddress, network } = proposal;

    const { t } = useTranslations();
    const { open } = useDialogContext();
    // Bound when the vote is started: the vote dialog can open later, after a token approval or from the feedback
    // dialog, when the URL may have changed, and its links must stay on the route the vote was started on.
    const route = useDaoRoute();

    const latestVote = useUserVote<ITokenVote>({ proposal, network });
    const plugins = useDaoPlugins({
        daoId,
        pluginAddress,
        includeSubPlugins: true,
        includeLinkedAccounts: true,
    })!;
    const plugin = plugins[0].meta as ILockToVotePlugin;

    const { buildEntityUrl } = useDaoChain({ network });
    const latestVoteTxHref = buildEntityUrl({
        type: ChainEntityType.TRANSACTION,
        id: latestVote?.transactionHash,
    });

    const { balance, allowance, approveTokens } = useLockToVoteData({
        plugin,
        daoId,
    });

    const [showOptions, setShowOptions] = useState(false);
    const [selectedOption, setSelectedOption] = useState<string | undefined>(
        latestVote?.voteOption.toString(),
    );

    const isVoteReplacement =
        proposal.settings.votingMode ===
        DaoLockToVoteVotingMode.VOTE_REPLACEMENT;

    const openVoteDialog = (option?: string, lockAmount?: bigint) => {
        const voteLabel = voteOptionToIndicator[option ?? ''];
        const voteDescription = t(
            `app.plugins.lockToVote.lockToVoteSubmitVote.${isVeto ? 'veto' : 'approve'}`,
        );
        const labelDescription =
            voteLabel === 'abstain' ? undefined : voteDescription;

        const vote = {
            value: Number(option),
            lockAmount,
            label: voteLabel,
            labelDescription,
        };
        const params: IVoteDialogParams<number, ILockToVoteOptionVoteDialog> = {
            daoId,
            proposal,
            vote,
            isVeto,
            plugin,
            target: plugin.lockManagerAddress,
        };

        open(GovernanceDialogId.VOTE, { params, route });
    };

    const { check: submitVoteGuard, result: canSubmitVote } =
        usePermissionCheckGuard({
            permissionNamespace: 'vote',
            slotId: GovernanceSlotId.GOVERNANCE_PERMISSION_CHECK_VOTE_SUBMISSION,
            plugin,
            daoId,
            proposal,
            onSuccess: () => setShowOptions(true),
        });

    const resetVoteOptions = useCallback(() => {
        setSelectedOption(latestVote?.voteOption.toString());
        setShowOptions(false);
    }, [latestVote]);

    const handleVoteClick = () =>
        canSubmitVote ? setShowOptions(true) : submitVoteGuard();

    const handleLockAndVote = (option?: string) => (lockAmount?: bigint) => {
        if (lockAmount != null && lockAmount > allowance) {
            approveTokens(lockAmount, () => openVoteDialog(option, lockAmount));
        } else {
            openVoteDialog(option, lockAmount);
        }
    };

    const openVoteFeedbackDialog = (option?: string) => {
        const onVoteClick = handleLockAndVote(option);
        const params: ILockToVoteSubmitVoteFeedbackDialogParams = {
            plugin,
            daoId,
            canVote: latestVote == null || isVoteReplacement, // available balance for locking is assumed here.
            onVoteClick,
        };
        open(LockToVotePluginDialogId.SUBMIT_VOTE_FEEDBACK, { params });
    };

    const handleSubmitVoteClick = () => {
        if (balance != null && balance > 0) {
            // offer user the option to lock additional tokens before voting
            openVoteFeedbackDialog(selectedOption);
        } else {
            openVoteDialog(selectedOption);
        }
    };

    useEffect(
        () => setSelectedOption(latestVote?.voteOption.toString()),
        [latestVote],
    );

    useEffect(() => {
        if (!canSubmitVote) {
            setShowOptions(false);
        }
    }, [canSubmitVote]);

    return (
        <div className="flex flex-col gap-group">
            {!showOptions && latestVote == null && (
                <Button className="w-fit" onClick={handleVoteClick} size="md">
                    {t(
                        'app.plugins.lockToVote.lockToVoteSubmitVote.buttons.vote',
                    )}
                </Button>
            )}
            {!showOptions && latestVote != null && (
                <div className="flex w-full flex-col items-center gap-group md:flex-row">
                    {latestVoteTxHref != null ? (
                        <Button
                            className="w-full md:w-fit"
                            href={latestVoteTxHref}
                            iconLeft={IconType.CHECKMARK}
                            size="md"
                            target="_blank"
                            variant="secondary"
                        >
                            {t(
                                'app.plugins.lockToVote.lockToVoteSubmitVote.buttons.submitted',
                            )}
                        </Button>
                    ) : (
                        <Button
                            className="w-full md:w-fit"
                            disabled
                            iconLeft={IconType.CHECKMARK}
                            size="md"
                            variant="secondary"
                        >
                            {t(
                                'app.plugins.lockToVote.lockToVoteSubmitVote.buttons.submitted',
                            )}
                        </Button>
                    )}
                    {/* In lock to vote we always show the update button. If vote replacement is enabled, then the user can
                    change their vote. Otherwise, they can only update their voting power on the existing choice. */}
                    <Button
                        className="w-full md:w-fit"
                        onClick={() => setShowOptions(true)}
                        size="md"
                        variant="tertiary"
                    >
                        {t(
                            'app.plugins.lockToVote.lockToVoteSubmitVote.buttons.update.vote',
                        )}
                    </Button>
                </div>
            )}
            {showOptions && (
                <Card className="p-inset-surface-wide shadow-surface-sm">
                    <TokenVotingOptions
                        disableOptions={
                            latestVote != null && !isVoteReplacement
                        }
                        isVeto={isVeto}
                        onChange={setSelectedOption}
                        // disabled if voted and not in replacement mode, only update is allowed
                        value={selectedOption}
                    />
                </Card>
            )}
            {showOptions && (
                <div className="flex w-full flex-col items-center gap-y-related md:flex-row md:gap-x-group">
                    <Button
                        className="w-full md:w-fit"
                        disabled={!selectedOption}
                        onClick={handleSubmitVoteClick}
                        size="md"
                        variant="primary"
                    >
                        {latestVote
                            ? t(
                                  'app.plugins.lockToVote.lockToVoteSubmitVote.buttons.update.submit',
                              )
                            : t(
                                  'app.plugins.lockToVote.lockToVoteSubmitVote.buttons.submit',
                              )}
                    </Button>
                    <Button
                        className="w-full md:w-fit"
                        onClick={resetVoteOptions}
                        size="md"
                        variant="tertiary"
                    >
                        {t(
                            'app.plugins.lockToVote.lockToVoteSubmitVote.buttons.cancel',
                        )}
                    </Button>
                </div>
            )}
        </div>
    );
};
