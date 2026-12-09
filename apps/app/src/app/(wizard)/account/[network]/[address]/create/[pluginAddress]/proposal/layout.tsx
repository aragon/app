import {
    type ILayoutWizardCreateWorkspaceProps,
    LayoutWizardCreateWorkspace,
} from '@/modules/workspace/components/layoutWizardCreateWorkspace';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

const Layout = (props: Omit<ILayoutWizardCreateWorkspaceProps, 'wizard'>) => (
    <LayoutWizardCreateWorkspace {...props} wizard="proposal" />
);

export const generateMetadata =
    workspaceMetadataUtils.createAccountMetadata('createProposal');

export default Layout;
