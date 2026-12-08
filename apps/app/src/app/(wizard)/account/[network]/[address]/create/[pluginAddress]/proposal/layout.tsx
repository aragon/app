import {
    type ILayoutWizardCreateWorkspaceProps,
    LayoutWizardCreateWorkspace,
} from '@/modules/workspace/components/layoutWizardCreateWorkspace';

const Layout = (props: Omit<ILayoutWizardCreateWorkspaceProps, 'wizard'>) => (
    <LayoutWizardCreateWorkspace {...props} wizard="proposal" />
);

export default Layout;
