// Imported from the page file (not the module barrel): the RSC pulls in
// server-only code that must stay out of the barrel's client graph.
import { WorkspaceAccountPermissionsPage } from '@/modules/workspace/pages/workspaceAccountPermissionsPage/workspaceAccountPermissionsPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata =
    workspaceMetadataUtils.createAccountMetadata('permissions');

export default WorkspaceAccountPermissionsPage;
