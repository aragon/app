import {
    type ILayoutWizardCreateWorkspaceProps,
    LayoutWizardCreateWorkspace,
} from '@/modules/workspace/components/layoutWizardCreateWorkspace';
import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

const Layout = (props: Omit<ILayoutWizardCreateWorkspaceProps, 'wizard'>) => (
    <LayoutWizardCreateWorkspace {...props} wizard="policy" />
);

export const generateMetadata =
    workspaceMetadataUtils.createAccountMetadata('createPolicy');

export default Layout;
