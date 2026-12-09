import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as NextNavigation from 'next/navigation';
import { queryClientConfig } from '@/modules/application/constants/reactQuery';
import * as useWalletAccountModule from '@/modules/application/hooks/useWalletAccount';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import {
    generateDao,
    generateDialogContext,
    ReactQueryWrapper,
} from '@/shared/testUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import {
    WorkspaceAccountInfoStatus,
    WorkspaceAccountInfoType,
    WorkspaceCoverageSource,
    WorkspaceCoverageStatus,
    workspaceQueryService,
} from '../../api/workspaceQueryService';
import {
    type IWorkspace,
    WorkspaceAccountType,
    workspaceService,
} from '../../api/workspaceService';
import type { IWorkspaceCreateAccountDialogParams } from '../../dialogs/workspaceCreateAccountDialog';
import { CurrentWorkspaceIdContext } from '../../hooks/useCurrentWorkspaceId';
import * as useWorkspaceAddAccountsDialogModule from '../../hooks/useWorkspaceAddAccountsDialog';
import * as useWorkspaceCreateAccountDialogModule from '../../hooks/useWorkspaceCreateAccountDialog';
import * as useWorkspaceDaosModule from '../../hooks/useWorkspaceDaos';
import * as useWorkspaceTodoDataModule from '../../hooks/useWorkspaceTodoData';
import {
    type IWorkspaceDetailsPageClientProps,
    WorkspaceDetailsPageClient,
} from './workspaceDetailsPageClient';

describe('<WorkspaceDetailsPageClient /> component', () => {
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const targetAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const walletAddress = '0x1c8Cae0e29e1a0dc65f0f0E4C74DCE9f9C9F4a2B';

    const getWorkspaceSpy = jest.spyOn(workspaceService, 'getWorkspace');
    const getAccountsSpy = jest.spyOn(workspaceQueryService, 'getAccounts');
    const getAssetListSpy = jest.spyOn(workspaceQueryService, 'getAssetList');
    // The real hook subscribes to the wagmi connection, which the page is not rendered under here; the to-do reader
    // is tested on its own.
    const useWalletAccountSpy = jest.spyOn(
        useWalletAccountModule,
        'useWalletAccount',
    );
    const useWorkspaceTodoDataSpy = jest.spyOn(
        useWorkspaceTodoDataModule,
        'useWorkspaceTodoData',
    );
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');

    const mockWallet = (connectedAddress?: string) =>
        useWalletAccountSpy.mockReturnValue({
            address: connectedAddress,
        } as unknown as ReturnType<
            typeof useWalletAccountModule.useWalletAccount
        >);

    let testIndex = 0;

    const buildWorkspace = (workspace?: Partial<IWorkspace>): IWorkspace => {
        testIndex += 1;

        return {
            id: `test-workspace-${testIndex.toString()}`,
            name: 'Test Workspace',
            description: 'A test workspace',
            avatar: null,
            links: [],
            accounts: [
                {
                    id: `${Network.ETHEREUM_SEPOLIA}-${address}`,
                    type: WorkspaceAccountType.DAO,
                    address,
                    network: Network.ETHEREUM_SEPOLIA,
                },
            ],
            targets: [],
            ...workspace,
        };
    };

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        getAccountsSpy.mockResolvedValue([
            {
                network: Network.ETHEREUM_SEPOLIA,
                address,
                type: WorkspaceAccountInfoType.DAO,
                status: WorkspaceAccountInfoStatus.AVAILABLE,
                indexed: true,
                name: 'Demo DAO',
            },
        ]);
        getAssetListSpy.mockResolvedValue({
            data: [],
            metadata: {
                page: 1,
                pageSize: 1,
                totalPages: 1,
                totalRecords: 0,
                totalAmountUsd: '14350000',
            },
            coverage: [],
            partial: false,
        });
        mockWallet(undefined);
        useWorkspaceTodoDataSpy.mockReturnValue({
            todos: [],
            isPending: false,
            isError: false,
            hasUnreadableAccounts: false,
        });
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams('ws=test-workspace') as unknown as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );
    });

    afterEach(() => {
        getWorkspaceSpy.mockReset();
        getAccountsSpy.mockReset();
        getAssetListSpy.mockReset();
        useWalletAccountSpy.mockReset();
        useWorkspaceTodoDataSpy.mockReset();
        useDialogContextSpy.mockReset();
        useSearchParamsSpy.mockReset();
    });

    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');

    // The gate above provides the ID of the workspace it resolved.
    const createTestComponent = (
        props?: Partial<IWorkspaceDetailsPageClientProps>,
        workspaceId = 'test-workspace',
    ) => {
        const completeProps: IWorkspaceDetailsPageClientProps = { ...props };

        // The query client must sit inside the gov-ui-kit provider, which carries a query client of its own that
        // would otherwise shadow this one.
        return (
            <GukModulesProvider>
                <ReactQueryWrapper client={new QueryClient(queryClientConfig)}>
                    <CurrentWorkspaceIdContext.Provider value={workspaceId}>
                        <WorkspaceDetailsPageClient {...completeProps} />
                    </CurrentWorkspaceIdContext.Provider>
                </ReactQueryWrapper>
            </GukModulesProvider>
        );
    };

    // The registry resolves a workspace by ID, so the page is rendered for the ID of the one being tested.
    const renderWorkspace = (workspace: IWorkspace) => {
        getWorkspaceSpy.mockResolvedValue(workspace);

        return render(createTestComponent(undefined, workspace.id));
    };

    it('renders nothing until the workspace resolves, the gate above owning that state', () => {
        getWorkspaceSpy.mockReturnValue(new Promise(() => undefined));
        const { container } = render(createTestComponent());

        expect(container).toBeEmptyDOMElement();
    });

    it('displays the workspace metadata on the page header', async () => {
        renderWorkspace(buildWorkspace());

        expect(await screen.findByText('Test Workspace')).toBeInTheDocument();
        expect(screen.getByText('A test workspace')).toBeInTheDocument();
    });

    it('displays the total balance of the accounts, then the account count, on the page header', async () => {
        renderWorkspace(
            buildWorkspace({
                targets: [
                    { address: targetAddress, network: Network.CITREA_MAINNET },
                ],
            }),
        );

        const balancesLabel = await screen.findByText(
            /workspaceDetailsPage\.stat\.balances$/,
        );
        const accountsLabel = screen.getByText(
            /workspaceDetailsPage\.stat\.accounts$/,
        );
        expect(
            balancesLabel.compareDocumentPosition(accountsLabel) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(await screen.findByText('$14.35M')).toBeInTheDocument();
        expect(screen.queryByText('USD')).not.toBeInTheDocument();
        expect(getAssetListSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                body: expect.objectContaining({
                    accounts: [{ network: Network.ETHEREUM_SEPOLIA, address }],
                }),
            }),
        );
        expect(
            screen.queryByText(/workspaceDetailsPage\.stat\.targets$/),
        ).not.toBeInTheDocument();
    });

    it('displays a dash as total balance while it is not known', async () => {
        getAssetListSpy.mockReturnValue(new Promise(() => undefined));
        renderWorkspace(buildWorkspace());

        expect(
            await screen.findByText(/workspaceDetailsPage\.stat\.balances$/),
        ).toBeInTheDocument();
        expect(screen.getByText('-')).toBeInTheDocument();
    });

    it('displays a dash as total balance when an account holds no row the index can vouch for', async () => {
        getAssetListSpy.mockResolvedValue({
            data: [],
            metadata: {
                page: 1,
                pageSize: 1,
                totalPages: 1,
                totalRecords: 0,
                totalAmountUsd: '0',
            },
            coverage: [
                {
                    account: { network: Network.ETHEREUM_SEPOLIA, address },
                    resource: 'assets',
                    source: WorkspaceCoverageSource.INDEX,
                    status: WorkspaceCoverageStatus.UNVERIFIED,
                },
            ],
            partial: false,
        });
        renderWorkspace(buildWorkspace());

        // Both reads resolve together, so the account name tells that the asset list has been read.
        expect(await screen.findByText('Demo DAO')).toBeInTheDocument();
        expect(screen.queryByText('$0.00')).not.toBeInTheDocument();
        expect(screen.getByText('-')).toBeInTheDocument();
    });

    it('displays the accounts with the name resolved by the accounts API', async () => {
        renderWorkspace(buildWorkspace());

        expect(
            await screen.findByText(/workspaceDetailsPage\.section\.accounts$/),
        ).toBeInTheDocument();
        await waitFor(() =>
            expect(screen.getByText('Demo DAO')).toBeInTheDocument(),
        );
    });

    it('displays the DAO accounts with their indexed name and avatar', async () => {
        const useWorkspaceDaosSpy = jest
            .spyOn(useWorkspaceDaosModule, 'useWorkspaceDaos')
            .mockReturnValue({
                daos: {
                    [`${Network.ETHEREUM_SEPOLIA}-${address}`]: generateDao({
                        name: 'Indexed DAO',
                        avatar: 'ipfs://avatar',
                    }),
                },
                isPending: false,
            });
        const workspace = buildWorkspace();

        try {
            renderWorkspace(workspace);

            expect(await screen.findByText('Indexed DAO')).toBeInTheDocument();
            expect(useWorkspaceDaosSpy).toHaveBeenCalledWith(
                workspace.accounts,
            );
        } finally {
            useWorkspaceDaosSpy.mockRestore();
        }
    });

    it('displays the to-do section above the accounts for a connected wallet', async () => {
        mockWallet(walletAddress);
        renderWorkspace(buildWorkspace());

        const todoTitle = await screen.findByText(
            /workspaceDetailsPage\.section\.todos$/,
        );
        const accountsTitle = screen.getByText(
            /workspaceDetailsPage\.section\.accounts$/,
        );

        expect(
            todoTitle.compareDocumentPosition(accountsTitle) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(
            screen.queryByText(
                /workspaceDetailsPage\.section\.todosDescription/,
            ),
        ).not.toBeInTheDocument();
    });

    it('asks to connect a wallet in the to-do section when none is connected', async () => {
        renderWorkspace(buildWorkspace());

        expect(await screen.findByText('Test Workspace')).toBeInTheDocument();
        expect(
            screen.getByText(/workspaceTodoList\.connect\.heading$/),
        ).toBeInTheDocument();
    });

    it('hides the to-do section for a workspace without accounts', async () => {
        renderWorkspace(buildWorkspace({ accounts: [] }));

        expect(await screen.findByText('Test Workspace')).toBeInTheDocument();
        expect(
            screen.queryByText(/workspaceDetailsPage\.section\.todos$/),
        ).not.toBeInTheDocument();
    });

    it('opens the add accounts dialog from a workspace with no account', async () => {
        const openAddAccounts = jest.fn();
        jest.spyOn(
            useWorkspaceAddAccountsDialogModule,
            'useWorkspaceAddAccountsDialog',
        ).mockReturnValue(openAddAccounts);
        const workspace = buildWorkspace({ accounts: [] });
        renderWorkspace(workspace);

        expect(
            await screen.findByText(
                /workspaceDetailsPage\.emptyAccounts\.heading$/,
            ),
        ).toBeInTheDocument();
        await userEvent.click(
            screen.getByRole('button', {
                name: /workspaceDetailsPage\.emptyAccounts\.action$/,
            }),
        );
        expect(openAddAccounts).toHaveBeenCalled();
    });

    it('opens the create account flow from a workspace with no account and adds the created account', async () => {
        const openCreateAccount = jest.fn();
        jest.spyOn(
            useWorkspaceCreateAccountDialogModule,
            'useWorkspaceCreateAccountDialog',
        ).mockReturnValue(openCreateAccount);
        const workspace = buildWorkspace({ accounts: [] });
        const addWorkspaceAccountSpy = jest
            .spyOn(workspaceService, 'addWorkspaceAccount')
            .mockResolvedValue(workspace);
        const trackSpy = jest
            .spyOn(plausibleAnalyticsUtils, 'track')
            .mockImplementation(() => undefined);
        renderWorkspace(workspace);

        await userEvent.click(
            await screen.findByRole('button', {
                name: /workspaceDetailsPage\.emptyAccounts\.createAction$/,
            }),
        );
        expect(openCreateAccount).toHaveBeenCalledTimes(1);

        const account = {
            id: `${Network.ETHEREUM_SEPOLIA}-${targetAddress}`,
            type: WorkspaceAccountType.SAFE,
            address: targetAddress,
            network: Network.ETHEREUM_SEPOLIA,
        };
        const [{ onCreated }] = openCreateAccount.mock.calls[0] as [
            IWorkspaceCreateAccountDialogParams,
        ];
        act(() => onCreated(account));

        await waitFor(() =>
            expect(addWorkspaceAccountSpy).toHaveBeenCalledWith({
                urlParams: { id: workspace.id },
                body: { account },
            }),
        );
        await waitFor(() =>
            expect(trackSpy).toHaveBeenCalledWith(
                'account_add_success',
                {
                    method: 'create',
                    accountType: 'safe',
                    network: Network.ETHEREUM_SEPOLIA,
                },
                {
                    targetNetwork: Network.ETHEREUM_SEPOLIA,
                    targetAddress,
                    targetWorkspaceId: workspace.id,
                },
            ),
        );
        expect(trackSpy).toHaveBeenCalledTimes(1);
        addWorkspaceAccountSpy.mockRestore();
        trackSpy.mockRestore();
    });

    it('hides the empty accounts state when the workspace has accounts', async () => {
        renderWorkspace(buildWorkspace());

        expect(await screen.findByText('Test Workspace')).toBeInTheDocument();
        expect(
            screen.queryByText(/workspaceDetailsPage\.emptyAccounts\.heading$/),
        ).not.toBeInTheDocument();
    });

    it('does not resolve accounts for a workspace that has none', async () => {
        renderWorkspace(buildWorkspace({ accounts: [] }));

        expect(await screen.findByText('Test Workspace')).toBeInTheDocument();
        expect(getAccountsSpy).not.toHaveBeenCalled();
    });
});
