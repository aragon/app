// Imported from the page file (not the module barrel): the RSC pulls in
// server-only prefetch code that must stay out of the barrel's client graph.
import { WorkspaceMembersPage } from '@/modules/workspace/pages/workspaceMembersPage/workspaceMembersPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata = () =>
    workspaceMetadataUtils.generatePageMetadata('members');

export default WorkspaceMembersPage;
