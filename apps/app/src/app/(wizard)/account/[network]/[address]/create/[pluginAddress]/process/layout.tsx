import {
    type ILayoutWizardCreateWorkspaceProps,
    LayoutWizardCreateWorkspace,
} from '@/modules/workspace/components/layoutWizardCreateWorkspace';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

const Layout = (props: Omit<ILayoutWizardCreateWorkspaceProps, 'wizard'>) => (
    <LayoutWizardCreateWorkspace {...props} wizard="process" />
);

export const generateMetadata =
    workspaceMetadataUtils.createAccountMetadata('createProcess');

export default Layout;
