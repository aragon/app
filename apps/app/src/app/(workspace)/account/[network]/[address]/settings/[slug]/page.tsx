import { WorkspaceProcessDetailsPage } from '@/modules/workspace/pages/workspaceProcessDetailsPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata =
    workspaceMetadataUtils.createAccountMetadata('settings');

export default WorkspaceProcessDetailsPage;
