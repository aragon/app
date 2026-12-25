import dynamic from 'next/dynamic';

export const SafeApproveTransactionDialog = dynamic(() =>
    import('./safeApproveTransactionDialog').then(
        (mod) => mod.SafeApproveTransactionDialog,
    ),
);
export type {
    ISafeApproveTransactionDialogParams,
    ISafeApproveTransactionDialogProps,
} from './safeApproveTransactionDialog.api';
