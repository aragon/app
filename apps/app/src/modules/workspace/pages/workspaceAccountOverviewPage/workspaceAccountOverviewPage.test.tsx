import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { DaoDashboardPage } from '@/modules/dashboard/pages/daoDashboardPage/daoDashboardPage';
import { Network } from '@/shared/api/daoService';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { WorkspaceDaoBoundary } from '../../components/workspaceDaoBoundary';
import type { IWorkspaceScopeAccount } from '../../utils/workspaceAccountInfoUtils';
import {
    type IWorkspaceAccountOverviewPageProps,
    WorkspaceAccountOverviewPage,
} from './workspaceAccountOverviewPage';
import { WorkspaceSafeDashboardPageClient } from './workspaceSafeDashboardPageClient';

jest.mock(
    '@/modules/dashboard/pages/daoDashboardPage/daoDashboardPage',
    () => ({
        DaoDashboardPage: jest.fn(() => (
            <div data-testid="dao-dashboard-mock" />
        )),
    }),
);

// An async server component reading the DAO, which belongs to its own tests.
jest.mock('../../components/workspaceDaoBoundary', () => ({
    WorkspaceDaoBoundary: jest.fn((props: { children: ReactNode }) => (
        <div data-testid="dao-boundary-mock">{props.children}</div>
    )),
}));

jest.mock('./workspaceSafeDashboardPageClient', () => ({
    WorkspaceSafeDashboardPageClient: jest.fn(() => (
        <div data-testid="safe-dashboard-mock" />
    )),
}));

describe('<WorkspaceAccountOverviewPage /> component', () => {
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const accountId = `${Network.ETHEREUM_SEPOLIA}-${address}`;

    const daoDashboardPageMock = DaoDashboardPage as jest.Mock;
    const daoBoundaryMock = WorkspaceDaoBoundary as jest.Mock;
    const safeDashboardClientMock =
        WorkspaceSafeDashboardPageClient as jest.Mock;

    afterEach(() => {
        daoDashboardPageMock.mockClear();
        daoBoundaryMock.mockClear();
        safeDashboardClientMock.mockClear();
    });

    const buildAccount = (
        type: WorkspaceAccountType,
    ): IWorkspaceScopeAccount => ({
        accountId,
        network: Network.ETHEREUM_SEPOLIA,
        address,
        type,
    });

    const createTestComponent = (
        props?: Partial<IWorkspaceAccountOverviewPageProps>,
    ) => {
        const completeProps: IWorkspaceAccountOverviewPageProps = {
            account: buildAccount(WorkspaceAccountType.DAO),
            workspaceParams: {},
            ...props,
        };

        return (
            <GukModulesProvider>
                <WorkspaceAccountOverviewPage {...completeProps} />
            </GukModulesProvider>
        );
    };

    describe('DAO account', () => {
        it('renders the DAO dashboard inside the boundary reading the DAO of the account', () => {
            render(createTestComponent());

            expect(screen.getByTestId('dao-boundary-mock')).toContainElement(
                screen.getByTestId('dao-dashboard-mock'),
            );
            expect(daoBoundaryMock).toHaveBeenCalledWith(
                expect.objectContaining({ daoId: accountId }),
                undefined,
            );
            expect(safeDashboardClientMock).not.toHaveBeenCalled();
        });

        it('hands the dashboard the account as DAO route parameters', async () => {
            render(createTestComponent());

            const dashboardProps = daoDashboardPageMock.mock.calls.at(
                -1,
            )?.[0] as { params: Promise<unknown> } | undefined;

            await expect(dashboardProps?.params).resolves.toEqual({
                network: Network.ETHEREUM_SEPOLIA,
                addressOrEns: address,
            });
        });

        it('hands the dashboard the workspace selection, so its links stay inside the workspace', () => {
            const workspaceParams = { ws: 'abc', scope: accountId };
            render(createTestComponent({ workspaceParams }));

            expect(daoDashboardPageMock).toHaveBeenCalledWith(
                expect.objectContaining({ workspaceParams }),
                undefined,
            );
        });

        it('keys the dashboard by the account, so it starts over when the scope changes', () => {
            const element = WorkspaceAccountOverviewPage({
                account: buildAccount(WorkspaceAccountType.DAO),
                workspaceParams: {},
            }) as ReactElement;

            expect(element.key).toEqual(accountId);
        });
    });

    describe('Safe account', () => {
        it('renders the Safe dashboard of the account', () => {
            render(
                createTestComponent({
                    account: buildAccount(WorkspaceAccountType.SAFE),
                }),
            );

            expect(
                screen.getByTestId('safe-dashboard-mock'),
            ).toBeInTheDocument();
            expect(daoDashboardPageMock).not.toHaveBeenCalled();
            expect(daoBoundaryMock).not.toHaveBeenCalled();
            expect(safeDashboardClientMock).toHaveBeenCalledWith(
                { network: Network.ETHEREUM_SEPOLIA, address },
                undefined,
            );
        });
    });
});
