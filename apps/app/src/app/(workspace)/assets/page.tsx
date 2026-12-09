import { WorkspaceAssetsPage } from '@/modules/workspace/pages/workspaceAssetsPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata = () =>
    workspaceMetadataUtils.generatePageMetadata('assets');

export default WorkspaceAssetsPage;
