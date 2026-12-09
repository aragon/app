// Imported from the page file (not the module barrel): the RSC pulls in
// server-only prefetch code that must stay out of the barrel's client graph.
import { WorkspaceDetailsPage } from '@/modules/workspace/pages/workspaceDetailsPage/workspaceDetailsPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata = () =>
    workspaceMetadataUtils.generatePageMetadata('overview');

export default WorkspaceDetailsPage;
