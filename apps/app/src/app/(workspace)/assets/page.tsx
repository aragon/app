import { WorkspaceAssetsPage } from '@/modules/workspace/pages/workspaceAssetsPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata =
    workspaceMetadataUtils.createPageMetadata('assets');

export default WorkspaceAssetsPage;
