import {
    type IWorkspaceAccountSectionRedirectPageProps,
    WorkspaceAccountSectionRedirectPage,
} from '@/modules/workspace/pages/workspaceAccountSectionRedirectPage';

const AccountSectionPage = (
    props: Omit<IWorkspaceAccountSectionRedirectPageProps, 'section'>,
) => <WorkspaceAccountSectionRedirectPage {...props} section="proposals" />;

export default AccountSectionPage;
