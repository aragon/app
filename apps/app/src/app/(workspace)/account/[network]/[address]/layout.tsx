import { LayoutWorkspaceAccount } from '@/modules/application/components/layouts/layoutWorkspaceAccount';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata =
    workspaceMetadataUtils.createAccountMetadata('overview');

export default LayoutWorkspaceAccount;
