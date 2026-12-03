import type { WorkspaceTrackStatus } from './enum';
import type { IWorkspaceAccountRef } from './workspaceAccountInfo';

/**
 * What the backend did with one account of a workspace asked to be tracked.
 */
export interface IWorkspaceTrackResult extends IWorkspaceAccountRef {
    /**
     * Outcome for the account.
     */
    status: WorkspaceTrackStatus;
    /**
     * Seconds to wait before asking again, set for `deferred` and for a rate-limited `unavailable`.
     */
    retryAfter?: number;
    /**
     * Why the Safe check failed, set for some `unsupported` and `unavailable` answers.
     */
    error?: {
        /**
         * Error code reported by the Safe source.
         */
        code: string;
    };
}
