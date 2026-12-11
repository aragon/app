import { WorkspaceTodosPage } from '@/modules/workspace/pages/workspaceTodosPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata =
    workspaceMetadataUtils.createPageMetadata('todos');

export default WorkspaceTodosPage;
