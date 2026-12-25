'use client';

import { keepPreviousData } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { safeShortNameFromNetwork } from '@/modules/application/utils/proxySafeUtils/safeTxServiceNetworks';
import { safeBodyPollInterval } from '@/modules/safe/constants/safeQueries';
import { useIsContractWallet } from '@/modules/safe/hooks/useIsContractWallet';
import { safeTransactionLifecycleUtils } from '@/modules/safe/utils/safeTransactionLifecycleUtils';
import { safeTransactionUtils } from '@/modules/safe/utils/safeTransactionUtils';
import { SppProposalType } from '@/plugins/sppPlugin/types';
import { sppStageUtils } from '@/plugins/sppPlugin/utils/sppStageUtils';
import {
    isAragonProposalReport,
    SafeServiceError,
    useSafeInfo,
    useSafePendingTransactions,
} from '@/shared/api/safeService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { safeMultisigTransactionUtils } from '../../utils/safeMultisigTransactionUtils';
import { useSafeSettledReport } from '../useSafeSettledReport';
import type {
    ISafeMultisigBodyReport,
    IUseSafeMultisigBodyStateParams,
    IUseSafeMultisigBodyStateReturn,
} from './useSafeMultisigBodyState.api';

/**
 * Composes the Safe reads and the pure liveness and correlation rules into the view model of a
 * Safe body card.
 *
 * The reads are wallet-independent: the card is informative to an observer with no wallet
 * connected, and polling never restarts on connect or account change. Only the actions depend on the
 * connected account.
 */
export const useSafeMultisigBodyState = (
    params: IUseSafeMultisigBodyStateParams,
): IUseSafeMultisigBodyStateReturn => {
    const { network, address, proposal, stage } = params;

    const { address: connectedAddress } = useWalletAccount();
    const isContractWallet = useIsContractWallet({
        address: connectedAddress,
        network,
    });
    const wallet = useMemo(
        () =>
            connectedAddress == null
                ? undefined
                : { address: connectedAddress, isContractWallet },
        [connectedAddress, isContractWallet],
    );

    const isNetworkSupported = safeShortNameFromNetwork(network) != null;
    const bodyResult = sppStageUtils.getBodyResult(
        proposal,
        address,
        stage.stageIndex,
    );
    const isSettled = bodyResult != null;

    /**
     * Whether a verdict landing now would still be recorded: `reportProposalResult` has no
     * deadline, so this turns on the stage still being the current one, never on the voting window
     * having elapsed.
     */
    const isStageCurrent =
        stage.stageIndex === proposal.stageIndex && !proposal.executed.status;

    /**
     * Whether it could still change anything. `maxAdvance` is an onchain bound - SPP's `state`
     * returns `Expired` once `lastStageTransition + maxAdvance` has passed, and advancing requires
     * `Advanceable` - so beyond it a Safe transaction still executes but the proposal is stuck.
     */
    const maxAdvanceDate = sppStageUtils.getStageMaxAdvance(proposal, stage);
    const canStillAffectOutcome =
        isStageCurrent &&
        maxAdvanceDate != null &&
        DateTime.now() < maxAdvanceDate;

    // The queue read costs Safe transaction service quota, so it polls only while it holds a
    // transaction that can still execute; otherwise the default focus refetch is enough.
    const [isQueueLive, setIsQueueLive] = useState(false);

    /**
     * A rate-limited read means the shared quota is already exhausted, so the poll must slow down
     * rather than keep asking at the normal cadence. The upstream `Retry-After` is honoured when it
     * is longer than the usual interval.
     */
    const pollWhile = useCallback(
        (isActive: boolean) =>
            ({ state }: { state: { error: unknown } }) => {
                if (!isActive) {
                    return false as const;
                }

                const retryAfter = SafeServiceError.isRateLimitedError(
                    state.error,
                )
                    ? state.error.retryAfter
                    : undefined;

                return Math.max(safeBodyPollInterval, (retryAfter ?? 0) * 1000);
            },
        [],
    );

    /**
     * Owners and threshold change with no DAO transaction and nothing queued: an owner added while
     * this page is open changes who may report and how many confirmations it takes. Tying this read
     * to the queue left the card describing the Safe as it was when the page loaded until a focus
     * change happened to refresh it.
     *
     * Affordable because it is served from Aragon's own contract reads, not the rate-limited Safe
     * service - so it follows what the body can still do rather than what is already queued.
     */
    const infoRefetchInterval = useMemo(
        () => pollWhile(canStillAffectOutcome || isQueueLive),
        [pollWhile, canStillAffectOutcome, isQueueLive],
    );
    const queueRefetchInterval = useMemo(
        () => pollWhile(isQueueLive),
        [pollWhile, isQueueLive],
    );

    const urlParams = useMemo(() => ({ network, address }), [network, address]);

    const {
        data: safeInfo,
        isLoading: isSafeInfoLoading,
        isError: isSafeInfoError,
        error: safeInfoError,
    } = useSafeInfo(
        { urlParams },
        { enabled: isNetworkSupported, refetchInterval: infoRefetchInterval },
    );

    const currentNonce = safeInfo?.nonce;

    const {
        data: pendingTransactions,
        isLoading: isTransactionsLoading,
        isError: isTransactionsError,
        error: transactionsError,
    } = useSafePendingTransactions(
        { urlParams },
        {
            // Read while this stage can still be reported on, which an indexed result does not end:
            // a Safe transaction has no expiry, so a queued report can execute later and overwrite
            // the recorded verdict. Past the stage the queue is moot and the read stops.
            enabled: isNetworkSupported && isStageCurrent,
            placeholderData: keepPreviousData,
            refetchInterval: queueRefetchInterval,
        },
    );

    /**
     * Only scanned once a verdict is recorded. Until then the queue holds everything worth showing,
     * and this read costs Safe quota where `info` does not.
     *
     * The recorded verdict bounds it instead of a date: `reportProposalResult` rejects only a
     * future stage, so a report can execute before its stage opened, and what identifies the right
     * transaction is the result it carried rather than when it ran.
     */
    const {
        settledReport,
        outcome: settledReportOutcome,
        isLoading: isSettledReportLoading,
        isError: isSettledReportError,
    } = useSafeSettledReport({
        network,
        address,
        pluginAddress: proposal.pluginAddress,
        proposalId: BigInt(proposal.proposalIndex),
        stageId: stage.stageIndex,
        resultType: bodyResult?.resultType ?? SppProposalType.NONE,
        enabled: isNetworkSupported && isSettled,
    });

    // The backend serves a stale payload rather than failing when its own fresh window has lapsed.
    // That is the right trade for a signing UI, but the user has to be told the count may lag.
    const isStale =
        pendingTransactions?.meta.stale === true ||
        safeInfo?.meta.stale === true;

    const rateLimitedError = [safeInfoError, transactionsError].find((error) =>
        SafeServiceError.isRateLimitedError(error),
    );

    const transactions = useMemo(
        () => pendingTransactions?.results ?? [],
        [pendingTransactions],
    );

    const liveTransactionCount =
        currentNonce == null
            ? 0
            : safeTransactionUtils.filterLiveTransactions({
                  transactions,
                  currentNonce,
              }).length;

    useEffect(() => {
        setIsQueueLive(liveTransactionCount > 0);
    }, [liveTransactionCount]);

    const { pluginAddress, proposalIndex } = proposal;
    const { stageIndex } = stage;

    const pendingReport = useMemo(() => {
        if (safeInfo == null) {
            return undefined;
        }

        const reports: ISafeMultisigBodyReport[] = [];

        for (const transaction of transactions) {
            const report =
                safeMultisigTransactionUtils.findProposalResultReport({
                    transaction,
                    pluginAddress,
                    proposalId: proposalIndex,
                    stageId: stageIndex,
                });

            if (report != null) {
                const competitors = safeTransactionUtils.getNonceCompetitors({
                    transactions,
                    transaction,
                });

                reports.push({
                    transaction,
                    report,
                    lifecycle: safeTransactionLifecycleUtils.getLifecycle({
                        transaction,
                        safe: {
                            ...safeInfo,
                            address,
                            chainId: networkDefinitions[network].id,
                        },
                        competitors,
                        wallet,
                        // The dialog follows an execution already sent, so the card keeps offering to open it.
                        hasPendingExecution: false,
                    }),
                    hasNonceCompetition: competitors.length > 0,
                });
            }
        }

        // A superseded report is only worth showing when nothing executable is left.
        return (
            reports.find(({ lifecycle }) => !lifecycle.slot.isNonceUsed) ??
            reports[0]
        );
    }, [
        transactions,
        safeInfo,
        address,
        network,
        wallet,
        pluginAddress,
        proposalIndex,
        stageIndex,
    ]);

    /**
     * The transaction this body's verdict rests on. The executed report wins: once a verdict is
     * recorded, a later queued attempt is an attempt, not the record. Counts and signers both come
     * from it, so they cannot disagree.
     *
     * The queue is therefore not a fallback once the body has settled. A decided body whose report
     * the scan did not recover has no confirmations to show - presenting an unexecuted attempt's
     * signatures as the verdict's would be the misattribution this read exists to prevent, and the
     * surfaces carry outcome-specific copy for exactly that gap.
     *
     * A superseded attempt still serves its own confirmations. They can never execute anything,
     * but they are what happened: an owner who signed needs to see their signature to understand
     * why the card is asking them to sign again, and the alert beside them says they are lost.
     */
    const reportTransaction = isSettled
        ? settledReport?.transaction
        : pendingReport?.transaction;

    // A queued report counts what the rules count, the current owners against the live threshold. A settled or superseded
    // one keeps its own record: later changes of the owners or the threshold do not rewrite what happened.
    const isReportQueued =
        !isSettled && pendingReport?.lifecycle.slot.isNonceUsed === false;
    const confirmations =
        (isReportQueued
            ? pendingReport?.lifecycle.approvals.confirmations
            : reportTransaction?.confirmations) ?? [];

    /**
     * Whether nothing in the queue holds the Safe's current nonce. Allocation hands out the lowest
     * free slot, so an empty current nonce is the one case where a newly proposed report executes
     * the moment it reaches threshold.
     */
    const isCurrentNonceFree =
        currentNonce != null &&
        !transactions.some(
            ({ nonce, isExecuted }) =>
                !isExecuted && BigInt(nonce) === BigInt(currentNonce),
        );

    const draftActions =
        safeInfo == null
            ? undefined
            : safeTransactionLifecycleUtils.getDraftActions({
                  safe: safeInfo,
                  isCurrentNonceFree,
                  wallet,
              });

    /**
     * The one Aragon proposal occupying the Safe's current nonce, from the backend's queue
     * correlation. Only a single unexecuted transaction on the current nonce carrying exactly one
     * distinct valid report qualifies: with competing transactions or several associations, naming
     * any one proposal would be misleading, so this stays undefined and the surface keeps its
     * plain numeric copy.
     */
    const nonceBlockerReport = useMemo(() => {
        if (currentNonce == null) {
            return undefined;
        }

        const blockers = transactions.filter(
            ({ nonce, isExecuted }) =>
                !isExecuted && BigInt(nonce) === BigInt(currentNonce),
        );

        if (blockers.length !== 1) {
            return undefined;
        }

        const reports = (blockers[0].aragonReports ?? []).filter(
            isAragonProposalReport,
        );
        const distinctReports = new Set(
            reports.map(
                ({ daoId, bodyId, proposalId }) =>
                    `${daoId}-${bodyId}-${proposalId.toString()}`,
            ),
        );

        return distinctReports.size === 1 ? reports[0] : undefined;
    }, [transactions, currentNonce]);

    return {
        safeInfo,
        /**
         * Each read only counts while it is the one being consulted: the queue while the stage is
         * reportable, the history scan once a verdict is recorded. Leaving the scan out made a
         * settled Votes tab claim "no confirmations yet" while it was still fetching.
         */
        isLoading:
            isSafeInfoLoading ||
            (isStageCurrent && isTransactionsLoading) ||
            isSettledReportLoading,
        isError:
            isSafeInfoError ||
            (isStageCurrent && isTransactionsError) ||
            isSettledReportError,
        isRateLimited: rateLimitedError != null,
        rateLimitedRetryAfter: rateLimitedError?.retryAfter,
        isStale,
        pendingReport,
        settledReport,
        settledReportOutcome,
        settledResultType: bodyResult?.resultType,
        isStageCurrent,
        canStillAffectOutcome,
        draftActions,
        nonceBlockerReport,
        signers: confirmations.map(({ owner }) => owner),
        /**
         * An executed transaction states the threshold the service recorded when it was mined: the live one would
         * restate today's rules as history, and a report executed by a 1-of-2 Safe would read "2 of 2" once the owners
         * raise the threshold. It is the best record available, not a guarantee, as the service can fall back to the
         * latest status of the Safe. When the scan cannot find the report, these stay empty and the surface says so
         * rather than inventing a count.
         */
        approvalsAmount: confirmations.length,
        minApprovals:
            (isReportQueued
                ? undefined
                : reportTransaction?.confirmationsRequired) ??
            (isSettled ? 0 : (safeInfo?.threshold ?? 0)),
        membersCount: safeInfo?.owners.length,
    };
};
