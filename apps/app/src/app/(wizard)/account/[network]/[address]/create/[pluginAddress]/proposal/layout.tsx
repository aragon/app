import {
    type ILayoutWizardCreateWorkspaceProps,
    LayoutWizardCreateWorkspace,
} from '@/modules/workspace/components/layoutWizardCreateWorkspace';

const Layout = (props: Omit<ILayoutWizardCreateWorkspaceProps, 'wizard'>) => (
    <LayoutWizardCreateWorkspace {...props} wizard="proposal" />
);

import { workspaceMetadataUtils } from '@/modules/workspace/utils/workspaceMetadataUtils';

export const generateMetadata = workspaceMetadataUtils.generateAccountMetadata;

export default Layout;
