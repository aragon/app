import type { ISafeDraftActions, ISafeLifecycle } from '@/modules/safe/types';
import type {
    ISppProposal,
    ISppStage,
    SppProposalType,
} from '@/plugins/sppPlugin/types';
import type { Network } from '@/shared/api/daoService';
import type {
    IAragonProposalReport,
    ISafeInfo,
    ISafeMultisigTransaction,
} from '@/shared/api/safeService';
import type { ISafeProposalResultReport } from '../../types';
import type { SafeSettledReportOutcome } from '../useSafeSettledReport';

export interface IUseSafeMultisigBodyStateParams {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe acting as the process body.
     */
    address: string;
    /**
     * Proposal the body has to report a result for.
     */
    proposal: ISppProposal;
    /**
     * Stage the body is set up on.
     */
    stage: ISppStage;
}

export interface ISafeMultisigBodyReport {
    /**
     * Safe transaction carrying the report, directly or inside a MultiSend batch.
     */
    transaction: ISafeMultisigTransaction;
    /**
     * Decoded report, including the governance effect it would produce.
     */
    report: ISafeProposalResultReport;
    /**
     * State of the transaction and what the connected wallet can do with it.
     */
    lifecycle: ISafeLifecycle;
    /**
     * Whether another queued transaction competes for the same nonce.
     */
    hasNonceCompetition: boolean;
}

/**
 * A report that has executed. Deliberately narrower than `ISafeMultisigBodyReport`: the
 * lifecycle and nonce competition are questions about whether a transaction can still execute,
 * and this one already has.
 */
export type ISafeMultisigSettledReport = Pick<
    ISafeMultisigBodyReport,
    'transaction' | 'report'
>;
export interface IUseSafeMultisigBodyStateReturn {
    /**
     * Live Safe state: owners, threshold, version and nonce.
     */
    safeInfo?: ISafeInfo;
    /**
     * Whether the Safe reads are still loading.
     */
    isLoading: boolean;
    /**
     * Whether the Safe state could not be read.
     */
    isError: boolean;
    /**
     * Whether the read failed because the shared Safe API quota is exhausted. A degraded state
     * rather than a bug: the poll backs off and recovers on its own, so it is rendered separately
     * from a generic error.
     */
    isRateLimited: boolean;
    /**
     * Seconds to wait, forwarded from the upstream `Retry-After`. Absent when upstream did not say.
     */
    rateLimitedRetryAfter?: number;
    /**
     * Whether the backend served this from its stale window because its fresh window had lapsed.
     * The data is usable and must be rendered, but a confirmation count may lag reality.
     */
    isStale: boolean;
    /**
     * Report queued for this proposal and stage, live or superseded.
     */
    pendingReport?: ISafeMultisigBodyReport;
    /**
     * Executed transaction that produced the recorded verdict, read from history once the body has
     * settled.
     *
     * The queue serves unexecuted transactions only, so this is the sole source of a settled
     * report's confirmations, the nonce it consumed and the onchain hash that executed it - none of
     * which the indexed result carries.
     */
    settledReport?: ISafeMultisigSettledReport;
    /**
     * Why the history scan stopped. Distinguishes a body that never reported from one whose report
     * sits beyond the scan's page budget, so the surface can say which it is instead of showing the
     * same blank for both.
     */
    settledReportOutcome?: SafeSettledReportOutcome;
    /**
     * Indexed SPP result for this body. A result does not close the queue: while the stage is still
     * current a queued report can execute and overwrite it, so both are read together.
     */
    settledResultType?: SppProposalType;
    /**
     * Whether a report executing now would still affect the outcome - true only while this stage is
     * the proposal's current stage and the proposal has not executed.
     *
     * `reportProposalResult` carries no deadline: it reverts only for a stage that has not started
     * yet, and records unconditionally otherwise. So the elapsed voting window does not decide
     * this, and a report landing after the window still counts. Past the stage it still succeeds
     * onchain but changes nothing.
     */
    isStageCurrent: boolean;
    /**
     * Whether executing could still change the outcome. `maxAdvance` is an onchain bound: once
     * `lastStageTransition + maxAdvance` has passed, SPP reports `Expired` and the stage can never
     * advance, so a Safe transaction still executes but the proposal stays where it is.
     */
    canStillAffectOutcome: boolean;
    /**
     * What the connected wallet can do when it has to propose a new report. Absent until the Safe is read.
     */
    draftActions?: ISafeDraftActions;
    /**
     * Aragon proposal occupying the Safe's current nonce, when the backend correlates that
     * transaction to exactly one. A Safe can be reused by anything, so an unmatched or ambiguous
     * blocker leaves this undefined and the surface says only which nonce is in the way.
     */
    nonceBlockerReport?: IAragonProposalReport;
    /**
     * Owners that confirmed the report the verdict rests on: the executed one once settled, the
     * queued one while it is still collecting.
     */
    signers: string[];
    /**
     * Confirmations collected by the report the verdict rests on.
     */
    approvalsAmount: number;
    /**
     * Confirmations required: the live threshold of the Safe while the report is queued, and what the service recorded
     * for a report that executed or whose nonce is used, since the threshold can change afterwards.
     */
    minApprovals: number;
    /**
     * Number of current Safe owners, including when displaying a settled report.
     */
    membersCount?: number;
}
