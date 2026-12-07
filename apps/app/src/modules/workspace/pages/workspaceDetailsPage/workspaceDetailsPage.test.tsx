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
import { WorkspaceAccountOverviewPage } from '../workspaceAccountOverviewPage/workspaceAccountOverviewPage';
import {
    type IWorkspaceDetailsPageProps,
    WorkspaceDetailsPage,
} from './workspaceDetailsPage';
import { WorkspaceDetailsPageClient } from './workspaceDetailsPageClient';

jest.mock('next/navigation-original', () => ({
    notFound: jest.fn(() => {
        throw new Error('NEXT_HTTP_ERROR_FALLBACK;404');
    }),
}));

jest.mock('./workspaceDetailsPageClient', () => ({
    WorkspaceDetailsPageClient: jest.fn(() => (
        <div data-testid="page-client-mock" />
    )),
}));

jest.mock(
    '../workspaceAccountOverviewPage/workspaceAccountOverviewPage',
    () => ({
        WorkspaceAccountOverviewPage: jest.fn(() => (
            <div data-testid="account-overview-mock" />
        )),
    }),
);

describe('<WorkspaceDetailsPage /> component', () => {
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const accountId = `${Network.ETHEREUM_SEPOLIA}-${address}`;
    const scopeAccount: IWorkspaceScopeAccount = {
        accountId,
        network: Network.ETHEREUM_SEPOLIA,
        address,
        type: WorkspaceAccountType.SAFE,
    };

    const notFoundMock = notFound as jest.MockedFunction<typeof notFound>;
    const isEnabledSpy = jest.spyOn(featureFlags, 'isEnabled');
    const resolveSectionScopeSpy = jest.spyOn(
        workspaceAccountInfoUtils,
        'resolveSectionScope',
    );
    const accountOverviewMock = WorkspaceAccountOverviewPage as jest.Mock;

    beforeEach(() => {
        isEnabledSpy.mockResolvedValue(true);
        resolveSectionScopeSpy.mockResolvedValue(undefined);
    });

    afterEach(() => {
        isEnabledSpy.mockReset();
        resolveSectionScopeSpy.mockReset();
        notFoundMock.mockClear();
        accountOverviewMock.mockClear();
        jest.mocked(WorkspaceDetailsPageClient).mockClear();
    });

    const createTestComponent = async (
        props?: Partial<IWorkspaceDetailsPageProps>,
    ) => {
        const completeProps: IWorkspaceDetailsPageProps = {
            searchParams: Promise.resolve({}),
            ...props,
        };
        const Component = await WorkspaceDetailsPage(completeProps);

        return <GukModulesProvider>{Component}</GukModulesProvider>;
    };

    it('renders the overview of the workspace on "All accounts" when the workspaces feature is enabled', async () => {
        render(await createTestComponent());

        expect(isEnabledSpy).toHaveBeenCalledWith('workspaces');
        expect(notFoundMock).not.toHaveBeenCalled();
        expect(screen.getByTestId('page-client-mock')).toBeInTheDocument();
        expect(WorkspaceDetailsPageClient).toHaveBeenCalledWith({}, undefined);
        expect(accountOverviewMock).not.toHaveBeenCalled();
    });

    it('renders the dashboard of the account in scope, with the workspace selection', async () => {
        resolveSectionScopeSpy.mockResolvedValue(scopeAccount);

        render(
            await createTestComponent({
                searchParams: Promise.resolve({ ws: 'abc', scope: accountId }),
            }),
        );

        expect(screen.getByTestId('account-overview-mock')).toBeInTheDocument();
        expect(accountOverviewMock).toHaveBeenCalledWith(
            {
                account: scopeAccount,
                workspaceParams: { ws: 'abc', scope: accountId },
            },
            undefined,
        );
        expect(WorkspaceDetailsPageClient).not.toHaveBeenCalled();
    });

    it('resolves the scope of the overview section from the search parameters', async () => {
        const searchParams = { ws: 'abc', scope: accountId };

        await createTestComponent({
            searchParams: Promise.resolve(searchParams),
        });

        expect(resolveSectionScopeSpy).toHaveBeenCalledWith(
            'overview',
            searchParams,
        );
    });

    it('lets the redirect of a scope it cannot serve through, rendering nothing', async () => {
        resolveSectionScopeSpy.mockRejectedValue(new Error('NEXT_REDIRECT'));

        await expect(createTestComponent()).rejects.toThrow('NEXT_REDIRECT');
        expect(WorkspaceDetailsPageClient).not.toHaveBeenCalled();
        expect(accountOverviewMock).not.toHaveBeenCalled();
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
