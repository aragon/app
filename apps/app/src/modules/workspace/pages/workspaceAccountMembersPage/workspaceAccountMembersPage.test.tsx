import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { DaoMembersPage } from '@/modules/governance/pages/daoMembersPage/daoMembersPage';
import { Network } from '@/shared/api/daoService';
import type { DaoRoute } from '@/shared/hooks/useDaoRoute';
import { WorkspaceAccountType } from '../../api/workspaceService';
import type { IWorkspaceScopeAccount } from '../../utils/workspaceAccountInfoUtils';
import { workspaceMembersCount } from '../workspaceMembersPage/workspaceMembersConstants';
import { WorkspaceMembersPageClient } from '../workspaceMembersPage/workspaceMembersPageClient';
import {
    type IWorkspaceAccountMembersPageProps,
    WorkspaceAccountMembersPage,
} from './workspaceAccountMembersPage';

jest.mock('@/modules/governance/pages/daoMembersPage/daoMembersPage', () => ({
    DaoMembersPage: jest.fn(() => <div data-testid="dao-members-mock" />),
}));

jest.mock('../workspaceMembersPage/workspaceMembersPageClient', () => ({
    WorkspaceMembersPageClient: jest.fn(() => (
        <div data-testid="members-client-mock" />
    )),
}));

describe('<WorkspaceAccountMembersPage /> component', () => {
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const accountId = `${Network.ETHEREUM_SEPOLIA}-${address}`;

    const daoMembersPageMock = DaoMembersPage as jest.Mock;
    const membersClientMock = WorkspaceMembersPageClient as jest.Mock;

    afterEach(() => {
        daoMembersPageMock.mockClear();
        membersClientMock.mockClear();
    });

    const buildAccount = (
        type: WorkspaceAccountType,
    ): IWorkspaceScopeAccount => ({
        accountId,
        network: Network.ETHEREUM_SEPOLIA,
        address,
        type,
    });

    const route: DaoRoute = {
        kind: 'workspace',
        ws: 'workspace-id',
        scope: accountId,
    };

    const createTestComponent = (
        props?: Partial<IWorkspaceAccountMembersPageProps>,
    ) => {
        const completeProps: IWorkspaceAccountMembersPageProps = {
            account: buildAccount(WorkspaceAccountType.DAO),
            route,
            ...props,
        };

        return (
            <GukModulesProvider>
                <WorkspaceAccountMembersPage {...completeProps} />
            </GukModulesProvider>
        );
    };

    describe('DAO account', () => {
        it('renders the DAO members page of the account', () => {
            render(createTestComponent());

            expect(screen.getByTestId('dao-members-mock')).toBeInTheDocument();
            expect(membersClientMock).not.toHaveBeenCalled();
        });

        it('hands the members page the account as DAO route parameters, with the filters as a dropdown and the workspace route', async () => {
            render(createTestComponent());

            const membersPageProps = daoMembersPageMock.mock.calls.at(
                -1,
            )?.[0] as
                | {
                      params: Promise<unknown>;
                      showFiltersAsDropdown: boolean;
                      route: unknown;
                  }
                | undefined;

            expect(membersPageProps?.showFiltersAsDropdown).toBe(true);
            expect(membersPageProps?.route).toEqual(route);
            await expect(membersPageProps?.params).resolves.toEqual({
                network: Network.ETHEREUM_SEPOLIA,
                addressOrEns: address,
            });
        });

        it('keys the page by the account, so it starts over when the scope changes', () => {
            const element = WorkspaceAccountMembersPage({
                account: buildAccount(WorkspaceAccountType.DAO),
                route,
            }) as ReactElement;

            expect(element.key).toEqual(accountId);
        });
    });

    describe('Safe account', () => {
        it('renders the workspace members page narrowed to the Safe', () => {
            render(
                createTestComponent({
                    account: buildAccount(WorkspaceAccountType.SAFE),
                }),
            );

            expect(
                screen.getByTestId('members-client-mock'),
            ).toBeInTheDocument();
            expect(daoMembersPageMock).not.toHaveBeenCalled();
            expect(membersClientMock).toHaveBeenCalledWith(
                { pageSize: workspaceMembersCount },
                undefined,
            );
        });
    });
});
