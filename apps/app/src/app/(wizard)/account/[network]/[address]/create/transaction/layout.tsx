import { LayoutWizardCreateWorkspaceTransaction } from '@/modules/workspace/components/layoutWizardCreateWorkspaceTransaction';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata =
    workspaceMetadataUtils.createAccountMetadata('createTransaction');

export default LayoutWizardCreateWorkspaceTransaction;
