// Imported from the page file (not the module barrel): the RSC pulls in
// server-only prefetch code that must stay out of the barrel's client graph.
import { WorkspaceAccountMemberDetailsPage } from '@/modules/workspace/pages/workspaceAccountMemberDetailsPage/workspaceAccountMemberDetailsPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata =
    workspaceMetadataUtils.createAccountMetadata('members');

export default WorkspaceAccountMemberDetailsPage;
