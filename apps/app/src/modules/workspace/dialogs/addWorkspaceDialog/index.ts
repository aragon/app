import dynamic from 'next/dynamic';

export const AddWorkspaceDialog = dynamic(() =>
    import('./addWorkspaceDialog').then((mod) => mod.AddWorkspaceDialog),
);

export type { IAddWorkspaceDialogProps } from './addWorkspaceDialog';
