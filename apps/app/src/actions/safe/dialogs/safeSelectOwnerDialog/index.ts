import dynamic from 'next/dynamic';

export const SafeSelectOwnerDialog = dynamic(() =>
    import('./safeSelectOwnerDialog').then((mod) => mod.SafeSelectOwnerDialog),
);

export type {
    ISafeSelectOwnerDialogParams,
    ISafeSelectOwnerDialogProps,
} from './safeSelectOwnerDialog';
