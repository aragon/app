import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import { GovernanceDialogId } from '@/modules/governance/constants/governanceDialogId';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext, ReactQueryWrapper } from '@/shared/testUtils';
import {
    type IWorkspace,
    type IWorkspaceAccount,
    useWorkspace,
    WorkspaceAccountType,
    workspaceService,
} from '../../api/workspaceService';
import type * as workspaceTransactionList from '../../components/workspaceTransactionList';
import { WorkspaceTransactionList } from '../../components/workspaceTransactionList';
import type * as workspaceTransactionsAsideCard from '../../components/workspaceTransactionsAsideCard';
import { WorkspaceTransactionsAsideCard } from '../../components/workspaceTransactionsAsideCard';
import { WorkspaceAccountState } from '../../constants/workspaceAccountState';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import type { IWorkspaceSelectAccountDialogParams } from '../../dialogs/workspaceSelectAccountDialog';
import type {
    IUseWorkspaceAccountOptionsResult,
    IWorkspaceAccountOption,
} from '../../hooks/useWorkspaceAccountOptions';
import * as useWorkspaceAccountOptionsModule from '../../hooks/useWorkspaceAccountOptions';
import * as useWorkspaceAccountsExecutePermissionModule from '../../hooks/useWorkspaceAccountsExecutePermission';
import {
    type IWorkspaceTransactionsPageClientProps,
    WorkspaceTransactionsPageClient,
} from './workspaceTransactionsPageClient';

jest.mock('../../components/workspaceTransactionsAsideCard', () => ({
    WorkspaceTransactionsAsideCard: jest.fn(() => (
        <div data-testid="aside-card-mock" />
    )),
}));

jest.mock('../../components/workspaceTransactionList', () => ({
    WorkspaceTransactionList: jest.fn(() => <div data-testid="list-mock" />),
}));

describe('<WorkspaceTransactionsPageClient /> component', () => {
    const daoAddress = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const safeAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';

    const getWorkspaceSpy = jest.spyOn(workspaceService, 'getWorkspace');
    const useWorkspaceAccountOptionsSpy = jest.spyOn(
        useWorkspaceAccountOptionsModule,
        'useWorkspaceAccountOptions',
    );
    const useWorkspaceAccountsExecutePermissionSpy = jest.spyOn(
        useWorkspaceAccountsExecutePermissionModule,
        'useWorkspaceAccountsExecutePermission',
    );
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');

    // The `returnTo` the create entry points add: this page, with the query it was opened with.
    const returnToQuery = (query: string) =>
        new URLSearchParams({ returnTo: `/transactions?${query}` }).toString();

    const mockSearchParams = (query: string) =>
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams(query) as unknown as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');

    const openMock = jest.fn();
    const closeMock = jest.fn();
    const pushMock = jest.fn();

    const createActionName = /useWorkspaceCreateTransactionAction\.label$/;

    const listMock = WorkspaceTransactionList as jest.Mock;
    const asideCardMock = WorkspaceTransactionsAsideCard as jest.Mock;

    const daoAccount: IWorkspaceAccount = {
        id: `${Network.ETHEREUM_SEPOLIA}-${daoAddress}`,
        type: WorkspaceAccountType.DAO,
        address: daoAddress,
        network: Network.ETHEREUM_SEPOLIA,
    };

    const safeAccount: IWorkspaceAccount = {
        id: `${Network.ETHEREUM_SEPOLIA}-${safeAddress}`,
        type: WorkspaceAccountType.SAFE,
        address: safeAddress,
        network: Network.ETHEREUM_SEPOLIA,
    };

    const allAccountsOption: IWorkspaceAccountOption = {
        id: 'all',
        label: 'All accounts',
        isAllAccounts: true,
        isExternal: false,
    };

    const daoOption: IWorkspaceAccountOption = {
        id: daoAccount.id,
        label: 'Demo DAO',
        account: daoAccount,
        isAllAccounts: false,
        isExternal: false,
    };

    const safeOption: IWorkspaceAccountOption = {
        id: safeAccount.id,
        label: 'Grants Safe',
        account: safeAccount,
        isAllAccounts: false,
        isExternal: false,
    };

    const buildWorkspace = (workspace?: Partial<IWorkspace>): IWorkspace => ({
        id: 'test-workspace',
        name: 'Test Workspace',
        description: 'A test workspace',
        avatar: null,
        links: [],
        accounts: [daoAccount, safeAccount],
        targets: [],
        ...workspace,
    });

    /**
     * Mocks the hook as "All accounts" does, the overrides standing in for an account scope. On "All accounts"
     * the DAO account is an option to switch to rather than the one being looked at.
     */
    const mockAccountOptions = (
        result?: Partial<IUseWorkspaceAccountOptionsResult>,
    ) =>
        useWorkspaceAccountOptionsSpy.mockImplementation(() => {
            // The page reads its accounts from the hook, derived here like the hook does: every account of the
            // workspace the test resolves on the aggregated scope, the account of the active option otherwise.
            const { data: workspace } = useWorkspace({
                urlParams: { id: 'demo' },
            });
            const activeOption =
                result != null && 'activeOption' in result
                    ? result.activeOption
                    : allAccountsOption;
            const isAllAccounts = result?.isAllAccounts ?? true;

            return {
                options: [allAccountsOption, daoOption],
                scope: undefined,
                activeOption,
                isAllAccounts,
                scopedAccounts: isAllAccounts
                    ? (workspace?.accounts ?? [])
                    : activeOption?.account != null
                      ? [activeOption.account]
                      : [],
                isPending: workspace == null,
                ...result,
            };
        });

    /**
     * Props of the last render of the transaction list.
     */
    const lastListProps = () =>
        listMock.mock.calls.at(-1)?.[0] as
            | workspaceTransactionList.IWorkspaceTransactionListProps
            | undefined;

    /**
     * Props of the last render of the aside card.
     */
    const lastAsideCardProps = () =>
        asideCardMock.mock.calls.at(-1)?.[0] as
            | workspaceTransactionsAsideCard.IWorkspaceTransactionsAsideCardProps
            | undefined;

    /**
     * Mocks the execute-permission check. The default is the no-permission case, as on the DAO transactions page.
     */
    const mockExecutePermissions = (
        permissions: Record<string, boolean> = {},
        isPending = false,
    ) =>
        useWorkspaceAccountsExecutePermissionSpy.mockReturnValue({
            permissions,
            isPending,
        });

    /**
     * Params of the last account-selection dialog the page opened.
     */
    const lastDialogParams = () =>
        (
            openMock.mock.calls.at(-1)?.[1] as
                | { params: IWorkspaceSelectAccountDialogParams }
                | undefined
        )?.params;

    beforeEach(() => {
        usePathnameSpy.mockReturnValue('/transactions');
        getWorkspaceSpy.mockResolvedValue(buildWorkspace());
        mockAccountOptions();
        mockExecutePermissions();
        mockSearchParams('ws=demo');
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open: openMock, close: closeMock }),
        );
        useRouterSpy.mockReturnValue({
            push: pushMock,
        } as unknown as AppRouterInstance);
    });

    afterEach(() => {
        usePathnameSpy.mockReset();
        getWorkspaceSpy.mockReset();
        useWorkspaceAccountOptionsSpy.mockReset();
        useWorkspaceAccountsExecutePermissionSpy.mockReset();
        useSearchParamsSpy.mockReset();
        useDialogContextSpy.mockReset();
        useRouterSpy.mockReset();
        asideCardMock.mockClear();
        listMock.mockClear();
        openMock.mockClear();
        closeMock.mockClear();
        pushMock.mockClear();
    });

    // The query client must sit inside the gov-ui-kit provider: that provider carries a query client of its own,
    // which would otherwise shadow this one and share its cache with every other test of this file.
    const createTestComponent = (
        props?: Partial<IWorkspaceTransactionsPageClientProps>,
    ) => {
        const completeProps: IWorkspaceTransactionsPageClientProps = {
            pageSize: 20,
            ...props,
        };

        return (
            <GukModulesProvider>
                <ReactQueryWrapper client={new QueryClient()}>
                    <WorkspaceTransactionsPageClient {...completeProps} />
                </ReactQueryWrapper>
            </GukModulesProvider>
        );
    };

    it('renders the aggregated list with every account of the workspace by default', async () => {
        render(createTestComponent());

        await waitFor(() =>
            expect(lastListProps()?.accounts).toEqual([
                daoAccount,
                safeAccount,
            ]),
        );
        expect(screen.getByTestId('list-mock')).toBeInTheDocument();
    });

    it('passes every account and the aggregated option to the aside card by default', async () => {
        render(createTestComponent());

        await waitFor(() =>
            expect(lastAsideCardProps()).toEqual({
                accounts: [daoAccount, safeAccount],
                pageSize: 20,
                activeOption: allAccountsOption,
            }),
        );
    });

    it('narrows the list to the selected DAO account', async () => {
        mockAccountOptions({
            scope: daoAccount.id,
            activeOption: daoOption,
            isAllAccounts: false,
        });
        render(createTestComponent());

        await waitFor(() =>
            expect(lastListProps()?.accounts).toEqual([daoAccount]),
        );
    });

    it('narrows the list to an account the workspace does not hold', async () => {
        const externalOption: IWorkspaceAccountOption = {
            ...daoOption,
            isExternal: true,
        };
        getWorkspaceSpy.mockResolvedValue(
            buildWorkspace({ accounts: [safeAccount] }),
        );
        mockAccountOptions({
            scope: daoAccount.id,
            activeOption: externalOption,
            isAllAccounts: false,
        });
        render(createTestComponent());

        await waitFor(() =>
            expect(lastListProps()?.accounts).toEqual([daoAccount]),
        );
    });

    // Until the type of an external account is resolved there is no account to narrow to, and the page must not
    // widen to every account of the workspace in the meantime. The aside card waits too, so the aggregated card
    // does not flash before the card of the account.
    it('lists no account and renders no aside card while the account the scope names is being resolved', async () => {
        mockAccountOptions({
            scope: daoAccount.id,
            activeOption: {
                id: daoAccount.id,
                label: '0x…',
                isAllAccounts: false,
                isExternal: true,
            },
            isAllAccounts: false,
            isPending: true,
        });
        render(createTestComponent());

        await waitFor(() => expect(lastListProps()?.accounts).toEqual([]));
        expect(lastListProps()?.isPending).toBeTruthy();
        expect(asideCardMock).not.toHaveBeenCalled();
    });

    // The card describes what the list shows, so both narrow from the same option rather than each resolving it.
    it('gives the aside card the same selection as the list under an account scope', async () => {
        mockAccountOptions({
            scope: daoAccount.id,
            activeOption: daoOption,
            isAllAccounts: false,
        });
        render(createTestComponent());

        await waitFor(() =>
            expect(lastAsideCardProps()).toEqual({
                accounts: [daoAccount],
                pageSize: 20,
                activeOption: daoOption,
            }),
        );
    });

    it('lists the Safe accounts of a workspace without DAO accounts', async () => {
        getWorkspaceSpy.mockResolvedValue(
            buildWorkspace({ accounts: [safeAccount] }),
        );
        mockAccountOptions({ options: [allAccountsOption] });
        render(createTestComponent());

        await waitFor(() =>
            expect(lastListProps()?.accounts).toEqual([safeAccount]),
        );
    });
    it('offers no create action when only a Safe the wallet does not own is in view', async () => {
        getWorkspaceSpy.mockResolvedValue(
            buildWorkspace({ accounts: [safeAccount] }),
        );
        render(createTestComponent());

        await waitFor(() =>
            expect(lastListProps()?.accounts).toEqual([safeAccount]),
        );
        expect(
            screen.queryByRole('button', { name: createActionName }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('link', { name: createActionName }),
        ).not.toBeInTheDocument();
    });

    // The selection dialog snapshots the permissions and destinations it is given, so an action offered while the
    // accounts that answered first say yes would freeze a disabled list that never catches up.
    it('offers no create action while the execute permissions are still being read', async () => {
        mockExecutePermissions({ [daoAccount.id]: true }, true);
        render(createTestComponent());

        await waitFor(() => expect(lastListProps()?.accounts).toHaveLength(2));
        expect(
            screen.queryByRole('button', { name: createActionName }),
        ).not.toBeInTheDocument();
    });

    it('offers no create action under an account scope while the reads are in flight', async () => {
        mockAccountOptions({
            scope: daoAccount.id,
            activeOption: daoOption,
            isAllAccounts: false,
        });
        mockExecutePermissions({ [daoAccount.id]: true }, true);
        render(createTestComponent());

        await waitFor(() =>
            expect(lastListProps()?.accounts).toEqual([daoAccount]),
        );
        expect(
            screen.queryByRole('link', { name: createActionName }),
        ).not.toBeInTheDocument();
    });

    it('asks which account to use when several are in view, listing the ones that cannot be used as disabled', async () => {
        mockExecutePermissions({ [daoAccount.id]: true });
        render(createTestComponent());

        const action = await screen.findByRole('button', {
            name: createActionName,
        });
        await userEvent.click(action);

        expect(openMock).toHaveBeenCalledWith(
            WorkspaceDialogId.SELECT_ACCOUNT,
            expect.anything(),
        );
        expect(lastDialogParams()).toEqual(
            expect.objectContaining({
                accounts: [daoAccount, safeAccount],
                variant: 'transaction',
                disabledAccountIds: [safeAccount.id],
            }),
        );
    });

    it('closes the selection and opens the create flow of the account that was picked', async () => {
        mockExecutePermissions({ [daoAccount.id]: true });
        render(createTestComponent());

        await userEvent.click(
            await screen.findByRole('button', { name: createActionName }),
        );
        lastDialogParams()?.onAccountSelected(daoAccount);

        expect(closeMock).toHaveBeenCalledWith(
            WorkspaceDialogId.SELECT_ACCOUNT,
        );
        expect(pushMock).toHaveBeenCalledWith(
            `/account/${daoAccount.network}/${daoAccount.address}/create/execute?ws=demo&${returnToQuery('ws=demo')}`,
        );
    });

    // The account is in scope already, so there is nothing to ask and the action is a plain link.
    it('links straight to the create flow of the account under an account scope', async () => {
        mockSearchParams(`ws=demo&scope=${daoAccount.id}`);
        mockAccountOptions({
            scope: daoAccount.id,
            activeOption: daoOption,
            isAllAccounts: false,
        });
        mockExecutePermissions({ [daoAccount.id]: true });
        render(createTestComponent());

        const action = await screen.findByRole('link', {
            name: createActionName,
        });

        expect(action).toHaveAttribute(
            'href',
            `/account/${daoAccount.network}/${daoAccount.address}/create/execute?ws=demo&scope=${daoAccount.id}&${returnToQuery(`ws=demo&scope=${daoAccount.id}`)}`,
        );
        // A link rather than the button the aggregated scope renders, so there is no selection step to open.
        expect(
            screen.queryByRole('button', { name: createActionName }),
        ).not.toBeInTheDocument();
        expect(openMock).not.toHaveBeenCalled();
    });

    // What keeps an account scope from reading the permission of every account of the workspace.
    it('checks the permission of the account in scope only', async () => {
        mockAccountOptions({
            scope: daoAccount.id,
            activeOption: daoOption,
            isAllAccounts: false,
        });
        render(createTestComponent());

        await waitFor(() =>
            expect(
                useWorkspaceAccountsExecutePermissionSpy,
            ).toHaveBeenCalledWith([daoAccount]),
        );
    });

    // Without the execute permission the transaction is a proposal, so the action opens the process selection.
    it('starts a proposal under the scope of a DAO account the wallet cannot execute on', async () => {
        mockAccountOptions({
            scope: daoAccount.id,
            activeOption: daoOption,
            isAllAccounts: false,
        });
        render(createTestComponent());

        await userEvent.click(
            await screen.findByRole('button', { name: createActionName }),
        );

        expect(openMock).toHaveBeenCalledWith(
            GovernanceDialogId.SELECT_PLUGIN,
            expect.objectContaining({
                params: expect.objectContaining({ daoId: daoAccount.id }),
                stack: false,
            }),
        );
        expect(
            screen.queryByRole('link', { name: createActionName }),
        ).not.toBeInTheDocument();
    });

    it('narrows the list and the aside card to the selected Safe account', async () => {
        mockAccountOptions({
            options: [allAccountsOption, daoOption, safeOption],
            scope: safeAccount.id,
            activeOption: safeOption,
            isAllAccounts: false,
        });
        render(createTestComponent());

        await waitFor(() =>
            expect(lastListProps()?.accounts).toEqual([safeAccount]),
        );
        await waitFor(() =>
            expect(lastAsideCardProps()).toEqual({
                accounts: [safeAccount],
                pageSize: 20,
                activeOption: safeOption,
            }),
        );
    });

    it('links straight to the create wizard of a Safe account the wallet owns under its scope', async () => {
        mockAccountOptions({
            options: [allAccountsOption, daoOption, safeOption],
            scope: safeAccount.id,
            activeOption: safeOption,
            isAllAccounts: false,
        });
        mockExecutePermissions({ [safeAccount.id]: true });
        render(createTestComponent());

        expect(
            await screen.findByRole('link', { name: createActionName }),
        ).toHaveAttribute(
            'href',
            `/account/${safeAccount.network}/${safeAccount.address}/create/transaction?ws=demo&${returnToQuery('ws=demo')}`,
        );
    });

    it('renders no create action for a Safe account the wallet does not own', async () => {
        mockAccountOptions({
            options: [allAccountsOption, daoOption, safeOption],
            scope: safeAccount.id,
            activeOption: safeOption,
            isAllAccounts: false,
        });
        mockExecutePermissions({ [safeAccount.id]: false });
        render(createTestComponent());

        await waitFor(() =>
            expect(lastListProps()?.accounts).toEqual([safeAccount]),
        );
        expect(
            screen.queryByRole('link', { name: createActionName }),
        ).not.toBeInTheDocument();
    });

    it('offers a Safe the wallet owns in the selection and opens its create wizard', async () => {
        mockExecutePermissions({ [safeAccount.id]: true });
        render(createTestComponent());

        await userEvent.click(
            await screen.findByRole('button', { name: createActionName }),
        );

        // A DAO takes a proposal, so only a Safe the wallet does not own would be disabled.
        expect(lastDialogParams()?.disabledAccountIds).toEqual([]);

        lastDialogParams()?.onAccountSelected(safeAccount);

        expect(closeMock).toHaveBeenCalledWith(
            WorkspaceDialogId.SELECT_ACCOUNT,
        );
        expect(pushMock).toHaveBeenCalledWith(
            `/account/${safeAccount.network}/${safeAccount.address}/create/transaction?ws=demo&${returnToQuery('ws=demo')}`,
        );
    });

    // No DAO to read: the page must stay readable, and a Safe has a create destination of its own.
    // A single account in view needs no selection, so the action links straight to its create wizard.
    it('describes the Safe accounts in the aside and links to the create wizard for a workspace holding only one Safe', async () => {
        getWorkspaceSpy.mockResolvedValue(
            buildWorkspace({ accounts: [safeAccount] }),
        );
        mockAccountOptions({ options: [allAccountsOption] });
        mockExecutePermissions({ [safeAccount.id]: true });
        render(createTestComponent());

        await waitFor(() =>
            expect(lastAsideCardProps()?.accounts).toEqual([safeAccount]),
        );
        expect(screen.getByTestId('list-mock')).toBeInTheDocument();
        expect(lastAsideCardProps()?.activeOption).toEqual(allAccountsOption);
        expect(
            await screen.findByRole('link', { name: createActionName }),
        ).toHaveAttribute(
            'href',
            `/account/${safeAccount.network}/${safeAccount.address}/create/transaction?ws=demo&${returnToQuery('ws=demo')}`,
        );
    });

    // There is nothing to list for an account the lookup cannot place, so the page says what the account is instead.
    it('renders the state of an external account the lookup cannot place', async () => {
        mockSearchParams(`ws=demo&scope=${daoAccount.id}`);
        mockAccountOptions({
            scope: daoAccount.id,
            activeOption: {
                id: daoAccount.id,
                label: '0x…',
                isAllAccounts: false,
                isExternal: true,
                accountState: WorkspaceAccountState.NOT_FOUND,
            },
            isAllAccounts: false,
            isPending: false,
        });
        render(createTestComponent());

        expect(
            await screen.findByText(
                /workspaceAccountStateCard\.notFound\.heading$/,
            ),
        ).toBeInTheDocument();
        expect(listMock).not.toHaveBeenCalled();
        expect(asideCardMock).not.toHaveBeenCalled();
    });
});
