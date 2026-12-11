import { WorkspaceProposalsPage } from '@/modules/workspace/pages/workspaceProposalsPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata =
    workspaceMetadataUtils.createPageMetadata('proposals');

export default WorkspaceProposalsPage;
