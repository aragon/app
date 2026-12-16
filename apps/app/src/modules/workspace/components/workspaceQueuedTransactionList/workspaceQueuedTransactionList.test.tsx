import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { TransactionSide } from '@/modules/finance/api/financeService';
import * as safeExecutionDetails from '@/modules/safe/components/safeExecutionDetails';
import * as safeTransactionSimulation from '@/modules/safe/components/safeTransactionSimulation';
import * as safeTransactionVoting from '@/modules/safe/components/safeTransactionVoting';
import { Network } from '@/shared/api/daoService';
import {
    generatePaginatedResponseMetadata,
    generateReactQueryInfiniteResultSuccess,
    ReactQueryWrapper,
} from '@/shared/testUtils';
import { AddressBookWrapper } from '@/shared/testUtils/addressBookTestUtils';
import * as workspaceQueryService from '../../api/workspaceQueryService';
import {
    WorkspaceCoverageSource,
    WorkspaceCoverageStatus,
    WorkspaceTransactionType,
} from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import {
    generateWorkspacePendingTransaction,
    generateWorkspaceQueryResponse,
    generateWorkspaceTransaction,
} from '../../testUtils';
import {
    type IWorkspaceQueuedTransactionListProps,
    WorkspaceQueuedTransactionList,
} from './workspaceQueuedTransactionList';

describe('<WorkspaceQueuedTransactionList /> component', () => {
    const address = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const accountRef = { network: Network.ETHEREUM_SEPOLIA, address };

    const useWorkspaceTransactionsSpy = jest.spyOn(
        workspaceQueryService,
        'useWorkspaceTransactions',
    );
    const safeExecutionDetailsSpy = jest.spyOn(
        safeExecutionDetails,
        'SafeExecutionDetails',
    );
    const safeTransactionVotingSpy = jest.spyOn(
        safeTransactionVoting,
        'SafeTransactionVoting',
    );
    const safeTransactionSimulationSpy = jest.spyOn(
        safeTransactionSimulation,
        'SafeTransactionSimulation',
    );

    const safeAccount: IWorkspaceAccount = {
        id: `${Network.ETHEREUM_SEPOLIA}-${address}`,
        type: WorkspaceAccountType.SAFE,
        address,
        network: Network.ETHEREUM_SEPOLIA,
    };

    const queued = (nonce: string) =>
        generateWorkspacePendingTransaction({
            id: `queued-${nonce}`,
            account: accountRef,
            network: Network.ETHEREUM_SEPOLIA,
            safeTxHash: `0x${nonce.padStart(64, '0')}`,
            nonce,
        });

    const executed = generateWorkspaceTransaction({
        id: 'executed-1',
        side: TransactionSide.EXECUTION,
        account: accountRef,
        safeTxHash: `0x${'e'.repeat(64)}`,
        nonce: '3',
    });

    const fetchNextPage = jest.fn();

    const mockTransactions = (
        transactions: workspaceQueryService.IWorkspaceTransaction[],
        options?: {
            hasNextPage?: boolean;
            isFetchNextPageError?: boolean;
            isFetching?: boolean;
            coverageStatus?: WorkspaceCoverageStatus;
        },
    ) =>
        useWorkspaceTransactionsSpy.mockReturnValue({
            ...generateReactQueryInfiniteResultSuccess({
                data: {
                    pages: [
                        generateWorkspaceQueryResponse({
                            data: transactions,
                            coverage:
                                options?.coverageStatus == null
                                    ? []
                                    : [
                                          {
                                              account: accountRef,
                                              resource: 'transactions',
                                              source: WorkspaceCoverageSource.SAFE,
                                              status: options.coverageStatus,
                                          },
                                      ],
                            metadata: generatePaginatedResponseMetadata({
                                totalRecords: transactions.length,
                            }),
                        }),
                    ],
                    pageParams: [],
                },
                hasNextPage: options?.hasNextPage ?? false,
                isFetching: options?.isFetching ?? false,
                fetchStatus: options?.isFetching ? 'fetching' : 'idle',
                fetchNextPage,
            }),
            // A failed next page puts the query in its error state and keeps the pages already read.
            ...(options?.isFetchNextPageError && {
                status: 'error',
                error: new Error('next page failed'),
                isError: true,
                isSuccess: false,
                isFetchNextPageError: true,
            }),
        } as unknown as ReturnType<
            typeof workspaceQueryService.useWorkspaceTransactions
        >);

    beforeEach(() => {
        mockTransactions([queued('5'), queued('6'), executed]);
        safeExecutionDetailsSpy.mockReturnValue(null);
        safeTransactionVotingSpy.mockReturnValue(null);
        safeTransactionSimulationSpy.mockReturnValue(null);
    });

    afterEach(() => {
        useWorkspaceTransactionsSpy.mockReset();
        safeExecutionDetailsSpy.mockReset();
        safeTransactionVotingSpy.mockReset();
        safeTransactionSimulationSpy.mockReset();
        fetchNextPage.mockReset();
    });

    // The query client must sit inside the gov-ui-kit provider: that provider carries a query client of its own,
    // which would otherwise shadow this one.
    const createTestComponent = (
        props?: Partial<IWorkspaceQueuedTransactionListProps>,
    ) => {
        const completeProps: IWorkspaceQueuedTransactionListProps = {
            accounts: [safeAccount],
            pageSize: 3,
            emptyState: {
                heading: 'Nothing queued',
                description: 'Create a transaction.',
            },
            ...props,
        };

        return (
            <GukModulesProvider>
                <ReactQueryWrapper client={new QueryClient()}>
                    {/* The name your workspace gives the Safe. */}
                    <AddressBookWrapper names={{ [address]: 'Grants Safe' }}>
                        <WorkspaceQueuedTransactionList {...completeProps} />
                    </AddressBookWrapper>
                </ReactQueryWrapper>
            </GukModulesProvider>
        );
    };

    it('reads the executions of the accounts from the workspace transactions endpoint', () => {
        render(createTestComponent());

        expect(useWorkspaceTransactionsSpy).toHaveBeenCalledWith(
            {
                body: {
                    accounts: [accountRef],
                    filters: { type: WorkspaceTransactionType.EXECUTION },
                    pagination: { pageSize: 20 },
                },
            },
            { enabled: true },
        );
    });

    it('lists the queued transactions only, with the rows of the transactions page', () => {
        render(createTestComponent());

        expect(screen.getByText('GS-5')).toBeInTheDocument();
        expect(screen.getByText('GS-6')).toBeInTheDocument();
        expect(screen.queryByText('GS-3')).not.toBeInTheDocument();
    });

    it('previews the first queued transactions, without pagination', () => {
        mockTransactions([queued('5'), queued('6'), queued('7'), executed]);
        render(createTestComponent({ pageSize: 2 }));

        expect(screen.getByText('GS-5')).toBeInTheDocument();
        expect(screen.getByText('GS-6')).toBeInTheDocument();
        expect(screen.queryByText('GS-7')).not.toBeInTheDocument();
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: /More/ }),
        ).not.toBeInTheDocument();
    });

    it('reports the number of queued transactions', () => {
        const onItemsCountChange = jest.fn();
        render(createTestComponent({ onItemsCountChange }));

        expect(onItemsCountChange).toHaveBeenLastCalledWith(2);
    });

    // The queued transactions come first, so a page ending on a queued one may be followed by more of the queue.
    it('reads the next page while the last execution read is still queued, the count unknown meanwhile', () => {
        mockTransactions([queued('5'), queued('6')], { hasNextPage: true });
        const onItemsCountChange = jest.fn();
        render(createTestComponent({ onItemsCountChange }));

        expect(fetchNextPage).toHaveBeenCalled();
        expect(onItemsCountChange).toHaveBeenLastCalledWith(undefined);
    });

    it('keeps the transactions read after the next page failed, warns that the queue may be incomplete and does not read it again', () => {
        mockTransactions([queued('5'), queued('6')], {
            hasNextPage: true,
            isFetchNextPageError: true,
        });
        const onItemsCountChange = jest.fn();
        render(createTestComponent({ onItemsCountChange }));

        expect(fetchNextPage).not.toHaveBeenCalled();
        expect(screen.getByText('GS-5')).toBeInTheDocument();
        expect(screen.getByText('GS-6')).toBeInTheDocument();
        expect(
            screen.getByText(
                'app.workspace.workspaceTransactionList.partialSingle',
            ),
        ).toBeInTheDocument();
        expect(onItemsCountChange).toHaveBeenLastCalledWith(2);
    });

    it('does not read the next page while another request is running', () => {
        mockTransactions([queued('5'), queued('6')], {
            hasNextPage: true,
            isFetching: true,
        });
        render(createTestComponent());

        expect(fetchNextPage).not.toHaveBeenCalled();
    });

    it('reads no further page once an executed transaction is reached', () => {
        mockTransactions([queued('5'), executed], { hasNextPage: true });
        render(createTestComponent());

        expect(fetchNextPage).not.toHaveBeenCalled();
    });

    it('renders the given empty state when nothing is queued', () => {
        mockTransactions([executed]);
        const onItemsCountChange = jest.fn();
        render(createTestComponent({ onItemsCountChange }));

        expect(screen.getByText('Nothing queued')).toBeInTheDocument();
        expect(onItemsCountChange).toHaveBeenLastCalledWith(0);
    });

    it('warns that the queue may be incomplete when the account could not be read', () => {
        mockTransactions([queued('5')], {
            coverageStatus: WorkspaceCoverageStatus.UNAVAILABLE,
        });
        render(createTestComponent());

        expect(
            screen.getByText(
                'app.workspace.workspaceTransactionList.partialSingle',
            ),
        ).toBeInTheDocument();
    });

    it('sends no request without accounts and renders the empty state', () => {
        mockTransactions([]);
        render(createTestComponent({ accounts: [] }));

        expect(useWorkspaceTransactionsSpy).toHaveBeenCalledWith(
            expect.anything(),
            { enabled: false },
        );
        expect(screen.getByText('Nothing queued')).toBeInTheDocument();
    });
});
