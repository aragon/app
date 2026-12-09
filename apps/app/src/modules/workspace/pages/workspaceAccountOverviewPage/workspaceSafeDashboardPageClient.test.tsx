import {
    AddressNetworkProvider,
    AddressResolutionProvider,
    addressEntryKey,
    CardEmptyState,
    GukModulesProvider,
    type IDataListContainerState,
} from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as NextNavigation from 'next/navigation';
import { useEffect } from 'react';
import * as useCurrentWorkspaceModule from '@/modules/addressBook/hooks/useCurrentWorkspace';
import { FinanceDialogId } from '@/modules/finance/constants/financeDialogId';
import { Network } from '@/shared/api/daoService';
import * as safeServiceApi from '@/shared/api/safeService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import {
    generateDialogContext,
    generateReactQueryInfiniteResultSuccess,
    generateReactQueryResultLoading,
    generateReactQueryResultSuccess,
    generateSafeInfoResponse,
} from '@/shared/testUtils';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import * as workspaceQueryService from '../../api/workspaceQueryService';
import {
    type IWorkspaceAssetListResponse,
    WorkspaceCoverageSource,
    WorkspaceCoverageStatus,
} from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { WorkspaceAssetList } from '../../components/workspaceAssetList';
import { WorkspaceQueuedTransactionList } from '../../components/workspaceQueuedTransactionList';
import { WorkspaceSafeAsideCard } from '../../components/workspaceSafeAsideCard';
import * as useWorkspaceAccountOptionsHook from '../../hooks/useWorkspaceAccountOptions';
import * as useWorkspaceCreateTransactionActionHook from '../../hooks/useWorkspaceCreateTransactionAction';
import { generateWorkspace } from '../../testUtils';
import {
    type IWorkspaceSafeDashboardPageClientProps,
    WorkspaceSafeDashboardPageClient,
} from './workspaceSafeDashboardPageClient';

interface IMockListProps {
    emptyState?: IDataListContainerState;
    onItemsCountChange?: (itemsCount?: number) => void;
}

// The lists are tested on their own; here they report the number of items set by the test and, without any, render
// the empty state they are given, as the data list does.
const mockItemsCounts: { queued?: number; assets?: number } = {};

const MockList: React.FC<IMockListProps & { itemsCount?: number }> = (
    props,
) => {
    const { emptyState, onItemsCountChange, itemsCount } = props;

    useEffect(() => {
        onItemsCountChange?.(itemsCount);
    }, [onItemsCountChange, itemsCount]);

    return itemsCount === 0 && emptyState != null ? (
        <CardEmptyState
            objectIllustration={{ object: 'ERROR' }}
            {...emptyState}
        />
    ) : null;
};

jest.mock('../../components/workspaceQueuedTransactionList', () => ({
    WorkspaceQueuedTransactionList: jest.fn((props: IMockListProps) => (
        <MockList {...props} itemsCount={mockItemsCounts.queued} />
    )),
}));

jest.mock('../../components/workspaceAssetList', () => ({
    ...jest.requireActual<object>('../../components/workspaceAssetList'),
    WorkspaceAssetList: jest.fn((props: IMockListProps) => (
        <MockList {...props} itemsCount={mockItemsCounts.assets} />
    )),
}));

jest.mock('../../components/workspaceSafeAsideCard', () => ({
    WorkspaceSafeAsideCard: jest.fn(() => null),
}));

describe('<WorkspaceSafeDashboardPageClient /> component', () => {
    const address = '0x1F01e6fe406295c9fe42189A2ef999636a04132a';
    const accountId = `${Network.ETHEREUM_SEPOLIA}-${address}`;

    const useSafeInfoSpy = jest.spyOn(safeServiceApi, 'useSafeInfo');
    const useWorkspaceAccountOptionsSpy = jest.spyOn(
        useWorkspaceAccountOptionsHook,
        'useWorkspaceAccountOptions',
    );
    const useWorkspaceAssetListSpy = jest.spyOn(
        workspaceQueryService,
        'useWorkspaceAssetList',
    );
    const useWorkspaceCreateTransactionActionSpy = jest.spyOn(
        useWorkspaceCreateTransactionActionHook,
        'useWorkspaceCreateTransactionAction',
    );
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');

    const queuedListMock =
        WorkspaceQueuedTransactionList as unknown as jest.Mock;
    const assetListMock = WorkspaceAssetList as unknown as jest.Mock;
    const asideCardMock = WorkspaceSafeAsideCard as jest.Mock;

    const open = jest.fn();
    const createTransactionUrl = `/account/${Network.ETHEREUM_SEPOLIA}/${address}/create/transaction?ws=demo&scope=${accountId}`;

    const safeAccount: IWorkspaceAccount = {
        id: accountId,
        type: WorkspaceAccountType.SAFE,
        address,
        network: Network.ETHEREUM_SEPOLIA,
    };

    const mockActiveOption = () => {
        const activeOption: useWorkspaceAccountOptionsHook.IWorkspaceAccountOption =
            {
                id: accountId,
                label: 'Grants Safe',
                hasName: true,
                account: safeAccount,
                isAllAccounts: false,
                isExternal: false,
            };

        useWorkspaceAccountOptionsSpy.mockReturnValue({
            options: [activeOption],
            scope: accountId,
            activeOption,
            isAllAccounts: false,
            scopedAccounts: [safeAccount],
            isPending: false,
        });
    };

    // The options are built from the workspace read, so none resolves the account until it lands.
    const mockUnresolvedOption = () =>
        useWorkspaceAccountOptionsSpy.mockReturnValue({
            options: [],
            scope: accountId,
            activeOption: undefined,
            isAllAccounts: false,
            scopedAccounts: [],
            isPending: true,
        });

    const mockAssetsPage = (page?: Partial<IWorkspaceAssetListResponse>) => {
        const response: IWorkspaceAssetListResponse = {
            data: [],
            metadata: {
                page: 1,
                pageSize: 3,
                totalPages: 1,
                totalRecords: 4,
                totalAmountUsd: '633820',
            },
            coverage: [
                {
                    account: { network: Network.ETHEREUM_SEPOLIA, address },
                    resource: 'assets',
                    source: WorkspaceCoverageSource.SAFE,
                    status: WorkspaceCoverageStatus.AVAILABLE,
                },
            ],
            partial: false,
            ...page,
        };
        useWorkspaceAssetListSpy.mockReturnValue(
            generateReactQueryInfiniteResultSuccess({
                data: { pages: [response], pageParams: [] },
            }),
        );
    };

    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');

    beforeEach(() => {
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams(
                `ws=demo&scope=${accountId}`,
            ) as unknown as ReturnType<typeof NextNavigation.useSearchParams>,
        );
        mockItemsCounts.queued = 2;
        mockItemsCounts.assets = 4;
        mockActiveOption();
        mockAssetsPage();
        useSafeInfoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateSafeInfoResponse({
                    address,
                    owners: ['0x1111', '0x2222', '0x3333'],
                    threshold: 2,
                    nonce: '12',
                    version: '1.4.1',
                }),
            }),
        );
        useWorkspaceCreateTransactionActionSpy.mockReturnValue({
            label: 'New transaction',
            href: createTransactionUrl,
        });
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
    });

    afterEach(() => {
        useSearchParamsSpy.mockReset();
        useSafeInfoSpy.mockReset();
        useWorkspaceAccountOptionsSpy.mockReset();
        useWorkspaceAssetListSpy.mockReset();
        useWorkspaceCreateTransactionActionSpy.mockReset();
        useDialogContextSpy.mockReset();
        queuedListMock.mockClear();
        assetListMock.mockClear();
        asideCardMock.mockClear();
        open.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IWorkspaceSafeDashboardPageClientProps>,
    ) => {
        const completeProps: IWorkspaceSafeDashboardPageClientProps = {
            network: Network.ETHEREUM_SEPOLIA,
            address,
            ...props,
        };

        return (
            <GukModulesProvider>
                <WorkspaceSafeDashboardPageClient {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('renders the header with the account as an address widget and the balance, threshold and nonce of the Safe', () => {
        const chainId = networkDefinitions[Network.ETHEREUM_SEPOLIA].id;
        const entries = new Map([
            [
                addressEntryKey(address, chainId),
                [{ label: 'Grants Safe', source: 'workspace' as const }],
            ],
        ]);
        // In the app, the route's network reaches the address output through AddressBookProvider.
        render(
            <AddressResolutionProvider entries={entries}>
                <AddressNetworkProvider chainId={chainId}>
                    {createTestComponent()}
                </AddressNetworkProvider>
            </AddressResolutionProvider>,
        );

        // The title names the account through the address widget, which opens the popover of its address.
        const title = screen.getByRole('heading', { level: 1 });
        expect(title).toHaveTextContent('Grants Safe');
        expect(title.querySelector('[data-address-trigger]')).not.toBeNull();
        expect(
            screen.getByText(/workspaceSafeDashboardPage\.stats\.balance$/),
        ).toBeInTheDocument();
        expect(screen.getByText('$633.82K')).toBeInTheDocument();
        expect(
            screen.getByText(/workspaceSafeDashboardPage\.stats\.threshold$/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                'app.safe.safeSettings.thresholdOfOwners (threshold=2,total=3)',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/workspaceSafeDashboardPage\.stats\.nonce$/),
        ).toBeInTheDocument();
        expect(screen.getByText('12')).toBeInTheDocument();
        expect(
            screen.queryByText(/workspaceSafeDashboardPage\.stats\.owners$/),
        ).not.toBeInTheDocument();
    });

    it('reads the balance from the first page of the asset list it renders', () => {
        render(createTestComponent());

        expect(useWorkspaceAssetListSpy).toHaveBeenCalledWith(
            {
                body: {
                    accounts: [{ network: Network.ETHEREUM_SEPOLIA, address }],
                    pagination: { pageSize: 3 },
                },
            },
            { enabled: true },
        );
    });

    // The backend does not read every Safe yet: an empty answer from a source that does not cover the Safe is no zero.
    it('shows a dash as balance while the assets of the Safe cannot be read', () => {
        mockAssetsPage({
            metadata: {
                page: 1,
                pageSize: 3,
                totalPages: 0,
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
        });
        render(createTestComponent());

        expect(screen.queryByText('$0.00')).not.toBeInTheDocument();
        expect(screen.queryByText('$0')).not.toBeInTheDocument();
        expect(screen.getAllByText('-')).toHaveLength(1);
    });

    it('shows dashes for the stats not read yet', () => {
        useSafeInfoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof safeServiceApi.useSafeInfo
            >,
        );
        useWorkspaceAssetListSpy.mockReturnValue(
            generateReactQueryResultLoading() as unknown as ReturnType<
                typeof workspaceQueryService.useWorkspaceAssetList
            >,
        );
        render(createTestComponent());

        expect(screen.getAllByText('-')).toHaveLength(3);
    });

    it('titles the page by the truncated address while no option resolves the account', () => {
        mockUnresolvedOption();
        render(createTestComponent());

        expect(
            screen.getByRole('heading', { level: 1, name: '0x1F01…132a' }),
        ).toBeInTheDocument();
    });

    it('renders the queued transactions, then the assets, with no members section', () => {
        render(createTestComponent());

        const headings = screen
            .getAllByRole('heading', { level: 2 })
            .map((heading) => heading.textContent);
        expect(headings).toEqual([
            expect.stringMatching(/main\.queued\.title$/),
            expect.stringMatching(/main\.assets\.title$/),
        ]);
        expect(queuedListMock).toHaveBeenCalledWith(
            expect.objectContaining({
                accounts: [safeAccount],
                pageSize: 3,
                isPending: false,
            }),
            undefined,
        );
    });

    it('links the queued transactions to the transactions page of the scope, the rest of the queue being listed there', () => {
        mockItemsCounts.assets = 0;
        render(createTestComponent());

        expect(
            screen.getByRole('link', { name: /page\.viewAll$/ }),
        ).toHaveAttribute('href', `/transactions?ws=demo&scope=${accountId}`);
    });

    it('hides the link of the queued transactions when nothing is queued', () => {
        mockItemsCounts.queued = 0;
        mockItemsCounts.assets = 0;
        render(createTestComponent());

        expect(
            screen.queryByRole('link', { name: /page\.viewAll$/ }),
        ).not.toBeInTheDocument();
    });

    it('creates a transaction from the account in scope with the shared action', () => {
        render(createTestComponent());

        expect(useWorkspaceCreateTransactionActionSpy).toHaveBeenCalledWith({
            accounts: [safeAccount],
            selectedAccount: safeAccount,
        });
    });

    it('renders the new transaction button next to the heading when something is queued', () => {
        render(createTestComponent());

        expect(
            screen.getByRole('link', { name: 'New transaction' }),
        ).toHaveAttribute('href', createTransactionUrl);
        expect(
            screen.queryByText(/main\.queued\.emptyState\.heading$/),
        ).not.toBeInTheDocument();
    });

    it('moves the new transaction button into the empty state when nothing is queued', () => {
        mockItemsCounts.queued = 0;
        render(createTestComponent());

        expect(
            screen.getByText(/main\.queued\.emptyState\.heading$/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/main\.queued\.emptyState\.description$/),
        ).toBeInTheDocument();
        // One button, the one of the empty state.
        expect(
            screen.getAllByRole('link', { name: 'New transaction' }),
        ).toHaveLength(1);
    });

    it('offers no new transaction button to a wallet that cannot create one', () => {
        useWorkspaceCreateTransactionActionSpy.mockReturnValue(undefined);
        render(createTestComponent());

        expect(
            screen.queryByRole('link', { name: 'New transaction' }),
        ).not.toBeInTheDocument();
    });

    it('leaves only the heading in the empty state of the queue for a wallet that cannot create a transaction', () => {
        useWorkspaceCreateTransactionActionSpy.mockReturnValue(undefined);
        mockItemsCounts.queued = 0;
        render(createTestComponent());

        expect(
            screen.getByText(/main\.queued\.emptyState\.heading$/),
        ).toBeInTheDocument();
        expect(
            screen.queryByText(/main\.queued\.emptyState\.description$/),
        ).not.toBeInTheDocument();
    });

    it('says the queued transactions are unavailable on a network the Safe service does not cover', () => {
        render(createTestComponent({ network: Network.CITREA_MAINNET }));

        expect(
            screen.getByText(
                /workspaceSafeDashboardPage\.main\.queued\.unavailable(?!Heading)/,
            ),
        ).toBeInTheDocument();
        expect(queuedListMock).not.toHaveBeenCalled();
        expect(useSafeInfoSpy).toHaveBeenCalledWith(expect.anything(), {
            enabled: false,
        });
        // The rest of the dashboard reads the workspace endpoints, which do not depend on the Safe service.
        expect(assetListMock).toHaveBeenCalled();
    });

    it('previews the assets of the Safe without pagination, with deposit next to the heading and a link to its assets page', async () => {
        // The avatar your workspace keeps for the Safe goes with the deposit.
        const useCurrentWorkspaceSpy = jest
            .spyOn(useCurrentWorkspaceModule, 'useCurrentWorkspace')
            .mockReturnValue(
                generateWorkspace({
                    aliases: [
                        {
                            address,
                            network: Network.ETHEREUM_SEPOLIA,
                            name: 'Grants Safe',
                            avatar: 'ipfs://safe-avatar',
                            updatedAt: 1,
                        },
                    ],
                }),
            );
        render(createTestComponent());

        expect(assetListMock).toHaveBeenCalledWith(
            expect.objectContaining({
                accounts: [{ network: Network.ETHEREUM_SEPOLIA, address }],
                pageSize: 3,
                isPending: false,
                hidePagination: true,
            }),
            undefined,
        );
        expect(
            screen
                .getAllByRole('link', { name: /page\.viewAll$/ })
                .map((link) => link.getAttribute('href')),
        ).toContain(`/assets?ws=demo&scope=${accountId}`);

        await userEvent.click(
            screen.getByRole('button', { name: /useDepositAction\.label$/ }),
        );
        expect(open).toHaveBeenCalledWith(FinanceDialogId.DEPOSIT, {
            params: {
                network: Network.ETHEREUM_SEPOLIA,
                address,
                name: 'Grants Safe',
                avatar: ipfsUtils.cidToSrc('ipfs://safe-avatar'),
            },
        });
        useCurrentWorkspaceSpy.mockRestore();
    });

    it('moves deposit into the empty state of the assets and hides their link when there are none', () => {
        mockItemsCounts.assets = 0;
        render(createTestComponent());

        expect(
            screen.getByText(/useDepositAction\.emptyState\.heading$/),
        ).toBeInTheDocument();
        expect(
            screen.getAllByRole('button', { name: /useDepositAction\.label$/ }),
        ).toHaveLength(1);
        expect(
            screen
                .getAllByRole('link', { name: /page\.viewAll$/ })
                .map((link) => link.getAttribute('href')),
        ).not.toContain(`/assets?ws=demo&scope=${accountId}`);
    });

    it('renders the Safe aside card of the account without stats, which the header states', () => {
        render(createTestComponent());

        expect(asideCardMock).toHaveBeenCalledWith(
            { account: safeAccount, title: 'Grants Safe', stats: [] },
            undefined,
        );
    });

    it('renders no aside card while the account is not resolved', () => {
        mockUnresolvedOption();
        render(createTestComponent());

        expect(asideCardMock).not.toHaveBeenCalled();
    });
});
