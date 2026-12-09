import { WorkspaceProposalsPage } from '@/modules/workspace/pages/workspaceProposalsPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata = () =>
    workspaceMetadataUtils.generatePageMetadata('proposals');

export default WorkspaceProposalsPage;
