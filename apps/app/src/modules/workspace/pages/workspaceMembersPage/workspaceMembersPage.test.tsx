import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { notFound } from 'next/navigation-original';
import { Network } from '@/shared/api/daoService';
import { featureFlags } from '@/shared/featureFlags';
import { WorkspaceAccountType } from '../../api/workspaceService';
import {
    type IWorkspaceScopeAccount,
    workspaceAccountInfoUtils,
} from '../../utils/workspaceAccountInfoUtils';
import { WorkspaceAccountMembersPage } from '../workspaceAccountMembersPage/workspaceAccountMembersPage';
import { workspaceMembersCount } from './workspaceMembersConstants';
import {
    type IWorkspaceMembersPageProps,
    WorkspaceMembersPage,
} from './workspaceMembersPage';
import { WorkspaceMembersPageClient } from './workspaceMembersPageClient';

jest.mock('next/navigation-original', () => ({
    notFound: jest.fn(() => {
        throw new Error('NEXT_HTTP_ERROR_FALLBACK;404');
    }),
}));

jest.mock('./workspaceMembersPageClient', () => ({
    WorkspaceMembersPageClient: jest.fn(() => (
        <div data-testid="page-client-mock" />
    )),
}));

jest.mock('../workspaceAccountMembersPage/workspaceAccountMembersPage', () => ({
    WorkspaceAccountMembersPage: jest.fn(() => (
        <div data-testid="account-members-mock" />
    )),
}));

describe('<WorkspaceMembersPage /> component', () => {
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const accountId = `${Network.ETHEREUM_SEPOLIA}-${address}`;
    const scopeAccount: IWorkspaceScopeAccount = {
        accountId,
        network: Network.ETHEREUM_SEPOLIA,
        address,
        type: WorkspaceAccountType.DAO,
    };

    const notFoundMock = notFound as jest.MockedFunction<typeof notFound>;
    const isEnabledSpy = jest.spyOn(featureFlags, 'isEnabled');
    const resolveSectionScopeSpy = jest.spyOn(
        workspaceAccountInfoUtils,
        'resolveSectionScope',
    );
    const accountMembersMock = WorkspaceAccountMembersPage as jest.Mock;

    beforeEach(() => {
        isEnabledSpy.mockResolvedValue(true);
        resolveSectionScopeSpy.mockResolvedValue(undefined);
    });

    afterEach(() => {
        isEnabledSpy.mockReset();
        resolveSectionScopeSpy.mockReset();
        notFoundMock.mockClear();
        accountMembersMock.mockClear();
        (WorkspaceMembersPageClient as jest.Mock).mockClear();
    });

    const createTestComponent = async (
        props?: Partial<IWorkspaceMembersPageProps>,
    ) => {
        const completeProps: IWorkspaceMembersPageProps = {
            searchParams: Promise.resolve({}),
            ...props,
        };
        const Component = await WorkspaceMembersPage(completeProps);

        return <GukModulesProvider>{Component}</GukModulesProvider>;
    };

    it('renders the aggregated members on "All accounts" when the workspaces feature is enabled', async () => {
        render(await createTestComponent());

        expect(isEnabledSpy).toHaveBeenCalledWith('workspaces');
        expect(notFoundMock).not.toHaveBeenCalled();
        expect(screen.getByTestId('page-client-mock')).toBeInTheDocument();
        expect(WorkspaceMembersPageClient).toHaveBeenCalledWith(
            { pageSize: workspaceMembersCount },
            undefined,
        );
        expect(accountMembersMock).not.toHaveBeenCalled();
    });

    it('renders the members of the account in scope', async () => {
        resolveSectionScopeSpy.mockResolvedValue(scopeAccount);

        render(await createTestComponent());

        expect(screen.getByTestId('account-members-mock')).toBeInTheDocument();
        expect(accountMembersMock).toHaveBeenCalledWith(
            { account: scopeAccount, route: { kind: 'workspace' } },
            undefined,
        );
        expect(WorkspaceMembersPageClient).not.toHaveBeenCalled();
    });

    it('resolves the scope of the members section from the search parameters', async () => {
        const searchParams = { ws: 'abc', scope: accountId };

        await createTestComponent({
            searchParams: Promise.resolve(searchParams),
        });

        expect(resolveSectionScopeSpy).toHaveBeenCalledWith(
            'members',
            searchParams,
        );
    });

    it('hands the account members the workspace route of the page', async () => {
        resolveSectionScopeSpy.mockResolvedValue(scopeAccount);
        const searchParams = { ws: 'abc', scope: accountId };

        render(
            await createTestComponent({
                searchParams: Promise.resolve(searchParams),
            }),
        );

        expect(accountMembersMock).toHaveBeenCalledWith(
            {
                account: scopeAccount,
                route: { kind: 'workspace', ...searchParams },
            },
            undefined,
        );
    });

    it('lets the redirect of a scope it cannot serve through, rendering nothing', async () => {
        resolveSectionScopeSpy.mockRejectedValue(new Error('NEXT_REDIRECT'));

        await expect(createTestComponent()).rejects.toThrow('NEXT_REDIRECT');
        expect(WorkspaceMembersPageClient).not.toHaveBeenCalled();
    });

    it('renders the 404 page when the workspaces feature is disabled', async () => {
        isEnabledSpy.mockResolvedValue(false);

        await expect(createTestComponent()).rejects.toThrow(
            'NEXT_HTTP_ERROR_FALLBACK;404',
        );
        expect(notFoundMock).toHaveBeenCalled();
        expect(resolveSectionScopeSpy).not.toHaveBeenCalled();
        expect(
            screen.queryByTestId('page-client-mock'),
        ).not.toBeInTheDocument();
    });
});
