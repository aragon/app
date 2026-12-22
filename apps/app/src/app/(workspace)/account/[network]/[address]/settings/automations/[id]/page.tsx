import { WorkspacePolicyDetailsPage } from '@/modules/workspace/pages/workspacePolicyDetailsPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata =
    workspaceMetadataUtils.createAccountMetadata('settings');

export default WorkspacePolicyDetailsPage;
