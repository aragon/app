import dynamic from 'next/dynamic';

export const WorkspaceAliasDialog = dynamic(() =>
    import('./workspaceAliasDialog').then((mod) => mod.WorkspaceAliasDialog),
);

export type {
    IWorkspaceAliasDialogParams,
    IWorkspaceAliasDialogProps,
} from './workspaceAliasDialog';
