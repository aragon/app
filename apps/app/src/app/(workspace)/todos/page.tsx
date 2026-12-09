import { WorkspaceTodosPage } from '@/modules/workspace/pages/workspaceTodosPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata = () =>
    workspaceMetadataUtils.generatePageMetadata('todos');

export default WorkspaceTodosPage;
