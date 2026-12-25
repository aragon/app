import dynamic from 'next/dynamic';

export const SafePermissionCheckDialog = dynamic(() =>
    import('./safePermissionCheckDialog').then(
        (mod) => mod.SafePermissionCheckDialog,
    ),
);
export type {
    ISafePermissionCheckDialogParams,
    ISafePermissionCheckDialogProps,
} from './safePermissionCheckDialog';
