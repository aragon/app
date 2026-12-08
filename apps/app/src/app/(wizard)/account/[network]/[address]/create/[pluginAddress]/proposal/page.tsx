import {
    type IWorkspaceCreatePageProps,
    WorkspaceCreatePage,
} from '@/modules/workspace/pages/workspaceCreatePage';

const Page = (props: Omit<IWorkspaceCreatePageProps, 'wizard'>) => (
    <WorkspaceCreatePage {...props} wizard="proposal" />
);

export default Page;
