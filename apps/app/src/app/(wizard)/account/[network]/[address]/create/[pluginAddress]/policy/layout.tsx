import {
    type ILayoutWizardCreateWorkspaceProps,
    LayoutWizardCreateWorkspace,
} from '@/modules/workspace/components/layoutWizardCreateWorkspace';

const Layout = (props: Omit<ILayoutWizardCreateWorkspaceProps, 'wizard'>) => (
    <LayoutWizardCreateWorkspace {...props} wizard="policy" />
);

export default Layout;
