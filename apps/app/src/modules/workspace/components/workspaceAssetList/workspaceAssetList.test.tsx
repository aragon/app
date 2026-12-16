import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { generateAsset } from '@/modules/finance/testUtils';
import { Network } from '@/shared/api/daoService';
import { ReactQueryWrapper } from '@/shared/testUtils';
import {
    type IWorkspaceAssetListResponse,
    WorkspaceCoverageSource,
    WorkspaceCoverageStatus,
    WorkspaceQueryServiceKey,
    workspaceQueryService,
} from '../../api/workspaceQueryService';
import * as useWorkspaceAssetListDataHook from '../../hooks/useWorkspaceAssetListData';
import * as useWorkspaceSyncingSafesHook from '../../hooks/useWorkspaceSyncingSafes';
import {
    type IWorkspaceAssetListProps,
    WorkspaceAssetList,
} from './workspaceAssetList';

describe('<WorkspaceAssetList /> component', () => {
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const account = { network: Network.ETHEREUM_SEPOLIA, address };

    // React Query dedupes by key, so each test gets its own account: a result cached by an earlier test would
    // otherwise satisfy a later render and its own mock would never be called.
    let testIndex = 0;
    const nextAccount = () => {
        testIndex += 1;
        return {
            ...account,
            address: address.replace(
                /.{2}$/,
                testIndex.toString().padStart(2, '0'),
            ),
        };
    };

    const getAssetListSpy = jest.spyOn(workspaceQueryService, 'getAssetList');

    const buildResponse = (
        response?: Partial<IWorkspaceAssetListResponse>,
    ): IWorkspaceAssetListResponse => ({
        data: [],
        metadata: { page: 1, pageSize: 20, totalPages: 1, totalRecords: 0 },
        coverage: [],
        partial: false,
        ...response,
    });

    const buildCoverage = (
        status: WorkspaceCoverageStatus,
        coverageAccount = account,
    ) => ({
        account: coverageAccount,
        resource: 'assets',
        source: WorkspaceCoverageSource.INDEX,
        status,
    });

    beforeEach(() => {
        getAssetListSpy.mockResolvedValue(buildResponse());
    });

    afterEach(() => {
        getAssetListSpy.mockReset();
    });

    const createTestComponent = (props?: Partial<IWorkspaceAssetListProps>) => {
        const completeProps: IWorkspaceAssetListProps = {
            accounts: [nextAccount()],
            pageSize: 20,
            ...props,
        };

        return (
            <ReactQueryWrapper client={new QueryClient()}>
                <GukModulesProvider>
                    <WorkspaceAssetList {...completeProps} />
                </GukModulesProvider>
            </ReactQueryWrapper>
        );
    };

    it('reads the assets of the given accounts', async () => {
        render(createTestComponent({ accounts: [account] }));

        await waitFor(() =>
            expect(getAssetListSpy).toHaveBeenCalledWith({
                body: { accounts: [account], pagination: { pageSize: 20 } },
            }),
        );
    });

    it('shows its empty state and not skeletons when the selection holds no account', async () => {
        render(createTestComponent({ accounts: [] }));

        expect(
            await screen.findByText(/workspaceAssetList\.emptyState\.heading$/),
        ).toBeInTheDocument();
        expect(getAssetListSpy).not.toHaveBeenCalled();
    });

    // Same empty selection as above, so what is asserted is that `isPending` wins over it: an empty selection that
    // is still being resolved is not an empty selection yet.
    it('stays in its loading state while the accounts are still being resolved', () => {
        render(createTestComponent({ accounts: [], isPending: true }));

        expect(
            screen.queryByText(/workspaceAssetList\.emptyState\.heading$/),
        ).not.toBeInTheDocument();
    });

    it('warns when an account could not be read', async () => {
        getAssetListSpy.mockResolvedValue(
            buildResponse({
                coverage: [buildCoverage(WorkspaceCoverageStatus.UNAVAILABLE)],
                partial: true,
            }),
        );
        render(createTestComponent());

        expect(
            await screen.findByText(/workspaceAssetList\.unavailable\.title$/),
        ).toBeInTheDocument();
    });

    it('does not warn for an unverified account, which is the permanent state of every non indexed account', async () => {
        getAssetListSpy.mockResolvedValue(
            buildResponse({
                coverage: [buildCoverage(WorkspaceCoverageStatus.UNVERIFIED)],
                partial: true,
            }),
        );
        render(createTestComponent());

        // Wait for the response to reach the component, otherwise the absence below is asserted on an empty tree.
        // The plain empty-state heading also proves the coverage was not treated as a failed read.
        expect(
            await screen.findByText(/workspaceAssetList\.emptyState\.heading$/),
        ).toBeInTheDocument();
        expect(
            screen.queryByText(/workspaceAssetList\.unavailable\.title$/),
        ).not.toBeInTheDocument();
    });

    it('renders the given empty state once every account was read', async () => {
        render(
            createTestComponent({
                emptyState: {
                    heading: 'No assets found',
                    description: 'Fund it.',
                },
            }),
        );

        expect(await screen.findByText('No assets found')).toBeInTheDocument();
    });

    // An unread account's assets are unknown, not missing: the warning says so above the given empty state.
    it('renders the given empty state under the warning while an account could not be read', async () => {
        getAssetListSpy.mockResolvedValue(
            buildResponse({
                coverage: [buildCoverage(WorkspaceCoverageStatus.UNAVAILABLE)],
                partial: true,
            }),
        );
        render(
            createTestComponent({
                emptyState: {
                    heading: 'No assets found',
                    description: 'Fund it.',
                },
            }),
        );

        expect(await screen.findByText('No assets found')).toBeInTheDocument();
        expect(
            screen.getByText(/workspaceAssetList\.unavailable\.title$/),
        ).toBeInTheDocument();
        expect(
            screen.queryByText(
                /workspaceAssetList\.emptyState\.unknownHeading$/,
            ),
        ).not.toBeInTheDocument();
    });

    // The index returns no row for an address it does not hold (a Safe it does not index), every Safe today.
    it('renders the given empty state when an unverified account returned no row', async () => {
        getAssetListSpy.mockResolvedValue(
            buildResponse({
                coverage: [buildCoverage(WorkspaceCoverageStatus.UNVERIFIED)],
                partial: true,
            }),
        );
        render(
            createTestComponent({
                emptyState: {
                    heading: 'No assets found',
                    description: 'Fund it.',
                },
            }),
        );

        expect(await screen.findByText('No assets found')).toBeInTheDocument();
        expect(
            screen.queryByText(/workspaceAssetList\.emptyState\.heading$/),
        ).not.toBeInTheDocument();
    });

    it('reports the total number of assets', async () => {
        getAssetListSpy.mockResolvedValue(
            buildResponse({
                data: [],
                metadata: {
                    page: 1,
                    pageSize: 20,
                    totalPages: 1,
                    totalRecords: 7,
                },
            }),
        );
        const onItemsCountChange = jest.fn();
        render(createTestComponent({ onItemsCountChange }));

        await waitFor(() =>
            expect(onItemsCountChange).toHaveBeenLastCalledWith(7),
        );
    });

    describe('while a Safe of the selection is being synced', () => {
        // Spied per test and restored after it, so the other tests of the file keep the real hook.
        let useWorkspaceSyncingSafesSpy: jest.SpyInstance;

        beforeEach(() => {
            useWorkspaceSyncingSafesSpy = jest.spyOn(
                useWorkspaceSyncingSafesHook,
                'useWorkspaceSyncingSafes',
            );
        });

        afterEach(() => {
            useWorkspaceSyncingSafesSpy.mockRestore();
            jest.useRealTimers();
        });

        it('says the assets of the Safe are on the way and reads them again until they arrive', async () => {
            jest.useFakeTimers();
            useWorkspaceSyncingSafesSpy.mockReturnValue({
                syncingAccounts: [account],
                isSyncing: true,
                isDelayed: false,
                refetchInterval: 30_000,
            });
            render(createTestComponent());

            expect(
                await screen.findByText(
                    /workspaceAssetList\.syncing\.descriptionSingle$/,
                ),
            ).toBeInTheDocument();
            // Its assets wait for the transfers alone, not for the history backfill.
            expect(useWorkspaceSyncingSafesSpy).toHaveBeenCalledWith(
                expect.any(Array),
                WorkspaceQueryServiceKey.ASSET_LIST,
            );
            await waitFor(() =>
                expect(getAssetListSpy).toHaveBeenCalledTimes(1),
            );

            await act(() => jest.advanceTimersByTimeAsync(30_000));
            await waitFor(() =>
                expect(getAssetListSpy).toHaveBeenCalledTimes(2),
            );
        });

        it('names the workspace rather than one Safe when the selection holds several accounts', async () => {
            useWorkspaceSyncingSafesSpy.mockReturnValue({
                syncingAccounts: [account],
                isSyncing: true,
                isDelayed: false,
                refetchInterval: 30_000,
            });
            render(createTestComponent({ accounts: [nextAccount(), account] }));

            expect(
                await screen.findByText(
                    /workspaceAssetList\.syncing\.description$/,
                ),
            ).toBeInTheDocument();
        });

        it('says the Safe is taking longer than usual once it is late', async () => {
            useWorkspaceSyncingSafesSpy.mockReturnValue({
                syncingAccounts: [account],
                isSyncing: true,
                isDelayed: true,
                refetchInterval: 300_000,
            });
            render(createTestComponent());

            expect(
                await screen.findByText(
                    /workspaceAssetList\.syncing\.delayedDescriptionSingle$/,
                ),
            ).toBeInTheDocument();
        });

        it('says nothing once every Safe is synced', async () => {
            useWorkspaceSyncingSafesSpy.mockReturnValue({
                syncingAccounts: [],
                isSyncing: false,
                isDelayed: false,
                refetchInterval: false,
            });
            render(createTestComponent());

            expect(
                await screen.findByText(
                    /workspaceAssetList\.emptyState\.heading$/,
                ),
            ).toBeInTheDocument();
            expect(
                screen.queryByText(/workspaceAssetList\.syncing\./),
            ).not.toBeInTheDocument();
        });
    });

    describe('pagination', () => {
        const useWorkspaceAssetListDataSpy = jest.spyOn(
            useWorkspaceAssetListDataHook,
            'useWorkspaceAssetListData',
        );

        beforeEach(() => {
            useWorkspaceAssetListDataSpy.mockReturnValue({
                onLoadMore: jest.fn(),
                assetList: [generateAsset()],
                state: 'idle',
                itemsCount: 5,
                unavailableAccounts: [],
                emptyState: { heading: '', description: '' },
                errorState: { heading: '', description: '' },
            } as unknown as ReturnType<
                typeof useWorkspaceAssetListDataHook.useWorkspaceAssetListData
            >);
        });

        afterEach(() => {
            useWorkspaceAssetListDataSpy.mockReset();
        });

        it('renders the data-list pagination by default', () => {
            render(createTestComponent({ pageSize: 1 }));

            expect(screen.getByRole('progressbar')).toBeInTheDocument();
        });

        it('does not render the data-list pagination when hidePagination is set to true', () => {
            render(createTestComponent({ pageSize: 1, hidePagination: true }));

            expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        });
    });
});
