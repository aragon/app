import dynamic from 'next/dynamic';

export const WorkspaceDeleteConfirmDialog = dynamic(() =>
    import('./workspaceDeleteConfirmDialog').then(
        (mod) => mod.WorkspaceDeleteConfirmDialog,
    ),
);

export type {
    IWorkspaceDeleteConfirmDialogParams,
    IWorkspaceDeleteConfirmDialogProps,
} from './workspaceDeleteConfirmDialog';
