import dynamic from 'next/dynamic';

export const WorkspaceRemoveAliasDialog = dynamic(() =>
    import('./workspaceRemoveAliasDialog').then(
        (mod) => mod.WorkspaceRemoveAliasDialog,
    ),
);

export type {
    IWorkspaceRemoveAliasDialogParams,
    IWorkspaceRemoveAliasDialogProps,
} from './workspaceRemoveAliasDialog';
