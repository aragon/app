import type { Network } from '@/shared/api/daoService';
import type { IDialogComponentProps } from '@/shared/components/dialogProvider';

export interface ISafeApproveTransactionDialogParams {
    /**
     * What the approval means to the owner, which only decides the texts: approving a rejection rejects the transaction
     * it competes with.
     */
    action: 'approve' | 'reject';
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe the transaction belongs to.
     */
    safeAddress: string;
    /**
     * Hash of the queued Safe transaction to approve. The dialog reads the transaction itself, so it never acts on a
     * stale copy held by the caller.
     */
    safeTxHash: string;
    /**
     * Called once the transaction has been approved, or can no longer be, for the caller to refresh the queries it owns.
     */
    onSafeStateChange?: () => void;
}

export interface ISafeApproveTransactionDialogProps
    extends IDialogComponentProps<ISafeApproveTransactionDialogParams> {}
