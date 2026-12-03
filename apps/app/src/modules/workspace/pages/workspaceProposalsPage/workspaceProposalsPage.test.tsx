import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { notFound } from 'next/navigation-original';
import type { ReactElement } from 'react';
import { Network } from '@/shared/api/daoService';
import { featureFlags } from '@/shared/featureFlags';
import { WorkspaceAccountType } from '../../api/workspaceService';
import {
    type IWorkspaceScopeAccount,
    workspaceAccountInfoUtils,
} from '../../utils/workspaceAccountInfoUtils';
import {
    type IWorkspaceProposalsPageProps,
    WorkspaceProposalsPage,
    workspaceProposalsCount,
} from './workspaceProposalsPage';
import { WorkspaceProposalsPageClient } from './workspaceProposalsPageClient';

jest.mock('next/navigation-original', () => ({
    notFound: jest.fn(() => {
        throw new Error('NEXT_HTTP_ERROR_FALLBACK;404');
    }),
}));

jest.mock('./workspaceProposalsPageClient', () => ({
    WorkspaceProposalsPageClient: jest.fn(() => (
        <div data-testid="page-client-mock" />
    )),
}));

describe('<WorkspaceProposalsPage /> component', () => {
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

    beforeEach(() => {
        isEnabledSpy.mockResolvedValue(true);
        resolveSectionScopeSpy.mockResolvedValue(undefined);
    });

    afterEach(() => {
        isEnabledSpy.mockReset();
        resolveSectionScopeSpy.mockReset();
        notFoundMock.mockClear();
        jest.mocked(WorkspaceProposalsPageClient).mockClear();
    });

    const renderPage = async (
        props?: Partial<IWorkspaceProposalsPageProps>,
    ) => {
        const completeProps: IWorkspaceProposalsPageProps = {
            searchParams: Promise.resolve({}),
            ...props,
        };

        return await WorkspaceProposalsPage(completeProps);
    };

    const createTestComponent = async (
        props?: Partial<IWorkspaceProposalsPageProps>,
    ) => <GukModulesProvider>{await renderPage(props)}</GukModulesProvider>;

    it('renders the client on "All accounts" when the workspaces feature is enabled', async () => {
        render(await createTestComponent());

        expect(isEnabledSpy).toHaveBeenCalledWith('workspaces');
        expect(notFoundMock).not.toHaveBeenCalled();
        expect(screen.getByTestId('page-client-mock')).toBeInTheDocument();
        expect(WorkspaceProposalsPageClient).toHaveBeenCalledWith(
            { pageSize: workspaceProposalsCount },
            undefined,
        );
    });

    it('resolves the scope of the proposals section from the search parameters', async () => {
        const searchParams = { ws: 'abc', scope: accountId };

        await renderPage({ searchParams: Promise.resolve(searchParams) });

        expect(resolveSectionScopeSpy).toHaveBeenCalledWith(
            'proposals',
            searchParams,
        );
    });

    it('keys the client by the account in scope, so its state starts over on a scope change', async () => {
        resolveSectionScopeSpy.mockResolvedValue(scopeAccount);

        const page = (await renderPage()) as ReactElement<{
            children: ReactElement;
        }>;

        expect(page.props.children.key).toEqual(accountId);
    });

    // A Safe has no proposals: `resolveSectionScope` sends it to its overview rather than rendering an empty list.

    it('lets the redirect of a scope it cannot serve through, rendering nothing', async () => {
        resolveSectionScopeSpy.mockRejectedValue(new Error('NEXT_REDIRECT'));

        await expect(createTestComponent()).rejects.toThrow('NEXT_REDIRECT');
        expect(WorkspaceProposalsPageClient).not.toHaveBeenCalled();
    });

    it('renders the 404 page without resolving the scope when the workspaces feature is disabled', async () => {
        isEnabledSpy.mockResolvedValue(false);

        await expect(createTestComponent()).rejects.toThrow(
            'NEXT_HTTP_ERROR_FALLBACK;404',
        );
        expect(notFoundMock).toHaveBeenCalled();
        expect(resolveSectionScopeSpy).not.toHaveBeenCalled();
    });
});
