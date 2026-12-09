import { WorkspaceAdminPage } from '@/modules/workspace/pages/workspaceAdminPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata = () =>
    workspaceMetadataUtils.generatePageMetadata('settings');

export default WorkspaceAdminPage;
