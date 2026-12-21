import dynamic from 'next/dynamic';

export const WorkspaceDeleteExportDialog = dynamic(() =>
    import('./workspaceDeleteExportDialog').then(
        (mod) => mod.WorkspaceDeleteExportDialog,
    ),
);

export type {
    IWorkspaceDeleteExportDialogParams,
    IWorkspaceDeleteExportDialogProps,
} from './workspaceDeleteExportDialog';
