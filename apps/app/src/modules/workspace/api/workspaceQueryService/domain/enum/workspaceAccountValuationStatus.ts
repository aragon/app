/**
 * Whether the value of an account could be read. Values match the backend response.
 */
export enum WorkspaceAccountValuationStatus {
    /**
     * The value was read, and is on the valuation.
     */
    AVAILABLE = 'available',
    /**
     * The account is not valued, e.g. it is on a testnet. Permanent for as long as the account stays what it is.
     */
    UNSUPPORTED = 'unsupported',
    /**
     * The value could not be read right now (rate limit, budget, provider down). Transient.
     */
    UNAVAILABLE = 'unavailable',
}
