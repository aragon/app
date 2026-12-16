import type { IMemberMetrics } from './memberMetrics';

export interface IMember {
    /**
     * Address of the member.
     */
    address: string;
    /**
     * ENS name linked to the member address, as the backend returns it. Not used for display: the address widgets name
     * the member through the address book.
     */
    ens: string | null;
    /**
     * Type of the member.
     */
    type: string;
    /**
     * Block number of the first activity of the member across all plugins.
     */
    firstActive: number | null;
    /**
     * Block number of the last activity of the member across all plugins.
     */
    lastActive: number | null;
    /**
     * Metrics of the member.
     */
    metrics: IMemberMetrics;
}
