import dynamic from 'next/dynamic';

export const DepositDialog = dynamic(() =>
    import('./depositDialog').then((mod) => mod.DepositDialog),
);

export type {
    IDepositDialogParams,
    IDepositDialogProps,
} from './depositDialog';
