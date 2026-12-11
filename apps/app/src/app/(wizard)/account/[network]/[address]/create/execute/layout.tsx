import { LayoutWizardCreateWorkspaceExecute } from '@/modules/workspace/components/layoutWizardCreateWorkspaceExecute';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata =
    workspaceMetadataUtils.createAccountMetadata('executeTransaction');

export default LayoutWizardCreateWorkspaceExecute;
