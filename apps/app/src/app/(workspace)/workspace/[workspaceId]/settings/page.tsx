import { WorkspaceAdminPage } from '@/modules/workspace/pages/workspaceAdminPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata =
    workspaceMetadataUtils.createPageMetadata('settings');

export default WorkspaceAdminPage;
