import type { WorkspaceAccountValuationStatus } from './enum';
import type { IWorkspaceAccountRef } from './workspaceAccountInfo';

export interface IWorkspaceAccountValuationTvl {
    /**
     * Total value in USD of the wallet behind the account, across every chain the provider covers, as a decimal string
     * with two decimals. It is the value of the whole address, not of one network: the same address on two networks
     * has the same value.
     */
    usd: string;
    /**
     * When the provider value was read, ISO 8601. It can be up to half an hour old, as values are cached.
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
