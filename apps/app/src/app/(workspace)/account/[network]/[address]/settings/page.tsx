// Imported from the page file (not the module barrel): the RSC pulls in
// server-only code that must stay out of the barrel's client graph.
import { WorkspaceAccountSettingsPage } from '@/modules/workspace/pages/workspaceAccountSettingsPage/workspaceAccountSettingsPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata =
    workspaceMetadataUtils.createAccountMetadata('settings');

export default WorkspaceAccountSettingsPage;
