/**
 * What the backend did with one account asked to be tracked. Values match the backend response.
 */
export enum WorkspaceTrackStatus {
    /**
     * An indexed DAO. It needs no registration.
     */
    DAO = 'dao',
    /**
     * A Safe registered before, by an admin or an earlier open. A Safe whose first sync never finished is repaired by
     * the backend, so the answer stays the same.
     */
    TRACKED = 'tracked',
    /**
     * A Safe registered by this request. Its first sync is queued, so its assets and transactions fill in over the
     * following minutes.
     */
    REGISTERED = 'registered',
    /**
     * A Safe that could not be registered this hour. Asking again after `retryAfter` seconds registers it.
     */
    DEFERRED = 'deferred',
    /**
     * Not a Safe, a network the Safe service does not cover, or a Safe an admin removed. Permanent: asking again
     * changes nothing.
     */
    UNSUPPORTED = 'unsupported',
    /**
     * The Safe check or the backend's job queue failed right now. Transient.
     */
    UNAVAILABLE = 'unavailable',
}
