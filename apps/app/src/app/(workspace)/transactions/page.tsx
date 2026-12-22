import { WorkspaceTransactionsPage } from '@/modules/workspace/pages/workspaceTransactionsPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata =
    workspaceMetadataUtils.createPageMetadata('transactions');

export default WorkspaceTransactionsPage;
