import dynamic from 'next/dynamic';

export const SafeExecuteTransactionDialog = dynamic(() =>
    import('./safeExecuteTransactionDialog').then(
        (mod) => mod.SafeExecuteTransactionDialog,
    ),
);
export type {
    ISafeExecuteTransactionDialogParams,
    ISafeExecuteTransactionDialogProps,
} from './safeExecuteTransactionDialog.api';
