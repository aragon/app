import type { WorkspaceAccountValuationStatus } from './enum';
import type { IWorkspaceAccountRef } from './workspaceAccountInfo';

export interface IWorkspaceAccountValuationTvl {
    /**
     * Value in USD that the address of the account holds on the account's own network, as a decimal string with two
     * decimals: the same address on two networks has two values.
     */
    usd: string;
    /**
     * When the provider value was read, ISO 8601. It can be up to a day old, as values are cached.
     */
    asOf: string;
}

export interface IWorkspaceAccountValuationError {
    /**
     * Error code reported by the backend, e.g. `rate-limited`.
     */
    code: string;
    /**
     * Seconds to wait before asking again, set when known.
     */
    retryAfter?: number;
}

/**
 * Value of an account as resolved by the workspace valuations API, for accounts that are not necessarily indexed,
 * e.g. the Safes suggested to a wallet.
 */
export interface IWorkspaceAccountValuation extends IWorkspaceAccountRef {
    /**
     * Whether the value could be read.
     */
    status: WorkspaceAccountValuationStatus;
    /**
     * Value of the account, set when the status is available.
     */
    tvl?: IWorkspaceAccountValuationTvl;
    /**
     * Error reported by the backend, set when the status is unavailable.
     */
    error?: IWorkspaceAccountValuationError;
}
