import type { IWorkspace } from '../../api/workspaceService';

export const generateWorkspace = (
    workspace?: Partial<IWorkspace>,
): IWorkspace => ({
    id: 'workspace',
    name: 'Workspace',
    description: '',
    avatar: null,
    links: [],
    accounts: [],
    targets: [],
    aliases: [],
    ...workspace,
});
