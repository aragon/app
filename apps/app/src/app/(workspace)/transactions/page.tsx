import { WorkspaceTransactionsPage } from '@/modules/workspace/pages/workspaceTransactionsPage';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata = () =>
    workspaceMetadataUtils.generatePageMetadata('transactions');

export default WorkspaceTransactionsPage;
