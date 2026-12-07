import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import safeWallet from '@/assets/images/safeWallet.png';
import { FinanceDialogId } from '@/modules/finance/constants/financeDialogId';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { FeatureFlagsProvider } from '@/shared/components/featureFlagsProvider';
import { generateDialogContext, ReactQueryWrapper } from '@/shared/testUtils';
import { workspaceQueryService } from '../../api/workspaceQueryService';
import {
    type IWorkspace,
    type IWorkspaceAccount,
    useWorkspace,
    WorkspaceAccountType,
    workspaceService,
} from '../../api/workspaceService';
import * as workspaceAssetsAsideCardModule from '../../components/workspaceAssetsAsideCard';
import { WorkspaceAccountState } from '../../constants/workspaceAccountState';
import type {
    IUseWorkspaceAccountOptionsResult,
    IWorkspaceAccountOption,
} from '../../hooks/useWorkspaceAccountOptions';
import * as useWorkspaceAccountOptionsModule from '../../hooks/useWorkspaceAccountOptions';
import {
    type IWorkspaceAssetsPageClientProps,
    WorkspaceAssetsPageClient,
} from './workspaceAssetsPageClient';

describe('<WorkspaceAssetsPageClient /> component', () => {
    const getWorkspaceSpy = jest.spyOn(workspaceService, 'getWorkspace');
    const getAccountsSpy = jest.spyOn(workspaceQueryService, 'getAccounts');
    const getWorkspaceAssetsSpy = jest.spyOn(
        workspaceQueryService,
        'getAssetList',
    );
    const useWorkspaceAccountOptionsSpy = jest.spyOn(
        useWorkspaceAccountOptionsModule,
        'useWorkspaceAccountOptions',
    );
    // Stubbed below: the aside renders a DAO card that reads the DAO, which belongs to its own tests. Here only
    // what the page hands it matters.
    const assetsAsideCardSpy = jest.spyOn(
        workspaceAssetsAsideCardModule,
        'WorkspaceAssetsAsideCard',
    );

    // React Query dedupes by key and the asset key is built from the accounts, so each test gets its own addresses:
    // otherwise a result cached by an earlier test satisfies the render and this test's own mock never runs.
    let testIndex = 0;
    const nextAddresses = () => {
        testIndex += 1;
        const suffix = testIndex.toString().padStart(2, '0');

        return {
            daoAddress: `0xE8fd9Fe445A037ee07fb98FDD4b146d939140${suffix}5`,
            safeAddress: `0xA941b1C1D9aDC88C9241aA3ACA59E8B8f03864${suffix}`,
        };
    };

    const buildDaoAccount = (daoAddress: string): IWorkspaceAccount => ({
        id: `ethereum-sepolia-${daoAddress}`,
        type: WorkspaceAccountType.DAO,
        address: daoAddress,
        network: Network.ETHEREUM_SEPOLIA,
    });

    const buildSafeAccount = (safeAddress: string): IWorkspaceAccount => ({
        id: `ethereum-sepolia-${safeAddress}`,
        type: WorkspaceAccountType.SAFE,
        address: safeAddress,
        network: Network.ETHEREUM_SEPOLIA,
    });

    const buildWorkspace = (params: {
        daoAddress: string;
        safeAddress: string;
    }): IWorkspace => ({
        id: 'test-workspace',
        name: 'Test Workspace',
        description: '',
        avatar: null,
        links: [],
        accounts: [
            buildDaoAccount(params.daoAddress),
            buildSafeAccount(params.safeAddress),
        ],
        targets: [],
    });

    const allAccountsOption: IWorkspaceAccountOption = {
        id: 'all',
        label: 'All accounts',
        isAllAccounts: true,
        isExternal: false,
    };

    const buildDaoOption = (daoAddress: string): IWorkspaceAccountOption => ({
        id: `ethereum-sepolia-${daoAddress}`,
        label: 'Demo DAO',
        account: buildDaoAccount(daoAddress),
        isAllAccounts: false,
        isExternal: false,
    });

    const buildSafeOption = (safeAddress: string): IWorkspaceAccountOption => ({
        id: `ethereum-sepolia-${safeAddress}`,
        label: 'Treasury Safe',
        account: buildSafeAccount(safeAddress),
        isAllAccounts: false,
        isExternal: false,
    });

    /**
     * Mocks the hook as the aggregated route does, the overrides standing in for an account-scoped route. The scoped
     * accounts are derived like the hook does: every account of the workspace the test resolves on the aggregated
     * scope, the account of the active option otherwise.
     */
    const mockAccountOptions = (
        daoAddress: string,
        overrides?: Partial<IUseWorkspaceAccountOptionsResult>,
    ) =>
        useWorkspaceAccountOptionsSpy.mockImplementation(() => {
            const { data: workspace } = useWorkspace({
                urlParams: { id: 'test-workspace' },
            });
            const activeOption =
                overrides != null && 'activeOption' in overrides
                    ? overrides.activeOption
                    : allAccountsOption;
            const isAllAccounts = overrides?.isAllAccounts ?? true;

            return {
                options: [allAccountsOption, buildDaoOption(daoAddress)],
                accountId: allAccountsOption.id,
                activeOption,
                isAllAccounts,
                scopedAccounts: isAllAccounts
                    ? (workspace?.accounts ?? [])
                    : activeOption?.account != null
                      ? [activeOption.account]
                      : [],
                isPending: workspace == null,
                ...overrides,
            };
        });

    const expectAssetsRequestedFor = async (accounts: IWorkspaceAccount[]) =>
        waitFor(() =>
            expect(getWorkspaceAssetsSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    body: expect.objectContaining({
                        accounts: accounts.map(({ network, address }) => ({
                            network,
                            address,
                        })),
                    }),
                }),
            ),
        );

    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const open = jest.fn();

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        assetsAsideCardSpy.mockImplementation(() => null);
        getAccountsSpy.mockResolvedValue([]);
        getWorkspaceAssetsSpy.mockResolvedValue({
            data: [],
            metadata: {
                page: 1,
                pageSize: 20,
                totalPages: 1,
                totalRecords: 7,
                totalAmountUsd: '1234',
            },
            coverage: [],
            partial: false,
        });
    });

    afterEach(() => {
        getWorkspaceSpy.mockReset();
        getAccountsSpy.mockReset();
        getWorkspaceAssetsSpy.mockReset();
        useWorkspaceAccountOptionsSpy.mockReset();
        assetsAsideCardSpy.mockReset();
        useDialogContextSpy.mockReset();
        open.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IWorkspaceAssetsPageClientProps>,
        accountOptions?: (addresses: {
            daoAddress: string;
            safeAddress: string;
        }) => Partial<IUseWorkspaceAccountOptionsResult>,
    ) => {
        const addresses = nextAddresses();
        getWorkspaceSpy.mockResolvedValue(buildWorkspace(addresses));
        mockAccountOptions(addresses.daoAddress, accountOptions?.(addresses));

        const completeProps: IWorkspaceAssetsPageClientProps = {
            pageSize: 20,
            ...props,
        };

        const component = (
            <ReactQueryWrapper client={new QueryClient()}>
                <FeatureFlagsProvider>
                    <GukModulesProvider>
                        <WorkspaceAssetsPageClient {...completeProps} />
                    </GukModulesProvider>
                </FeatureFlagsProvider>
            </ReactQueryWrapper>
        );

        return { component, ...addresses };
    };

    it('reads the workspace assets API for the aggregated scope, with every account', async () => {
        const { component, daoAddress, safeAddress } = createTestComponent();
        render(component);

        await expectAssetsRequestedFor([
            buildDaoAccount(daoAddress),
            buildSafeAccount(safeAddress),
        ]);
    });

    it('reads the workspace assets API for a DAO account scope, with that account only', async () => {
        const { component, daoAddress } = createTestComponent(
            undefined,
            ({ daoAddress: address }) => ({
                accountId: `ethereum-sepolia-${address}`,
                activeOption: buildDaoOption(address),
                isAllAccounts: false,
            }),
        );
        render(component);

        await expectAssetsRequestedFor([buildDaoAccount(daoAddress)]);
    });

    it('narrows the assets to the Safe the route names', async () => {
        const { component, safeAddress } = createTestComponent(
            undefined,
            ({ safeAddress: address }) => ({
                accountId: `ethereum-sepolia-${address}`,
                activeOption: buildSafeOption(address),
                isAllAccounts: false,
            }),
        );
        render(component);

        await expectAssetsRequestedFor([buildSafeAccount(safeAddress)]);
    });

    it('hands the Safe option to the aside card', async () => {
        const { component, safeAddress } = createTestComponent(
            undefined,
            ({ safeAddress: address }) => ({
                accountId: `ethereum-sepolia-${address}`,
                activeOption: buildSafeOption(address),
                isAllAccounts: false,
            }),
        );
        render(component);

        await waitFor(() =>
            expect(assetsAsideCardSpy).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    activeOption: buildSafeOption(safeAddress),
                }),
                undefined,
            ),
        );
    });

    it('narrows the assets to an account the workspace does not hold', async () => {
        const externalAccount = buildDaoAccount(nextAddresses().daoAddress);
        const externalOption: IWorkspaceAccountOption = {
            id: externalAccount.id,
            label: 'External DAO',
            account: externalAccount,
            isAllAccounts: false,
            isExternal: true,
        };
        const { component } = createTestComponent(undefined, () => ({
            accountId: externalAccount.id,
            activeOption: externalOption,
            isAllAccounts: false,
        }));
        render(component);

        await expectAssetsRequestedFor([externalAccount]);
    });

    // The type of an external account is still being resolved, so there is no account to narrow to yet. The page
    // must not widen to every account of the workspace in the meantime.
    it('reads no assets while the account the route names is being resolved', async () => {
        const externalAccountId = `ethereum-sepolia-${nextAddresses().daoAddress}`;
        const { component } = createTestComponent(undefined, () => ({
            accountId: externalAccountId,
            activeOption: {
                id: externalAccountId,
                label: '0x…',
                isAllAccounts: false,
                isExternal: true,
            },
            isAllAccounts: false,
            isPending: true,
        }));
        render(component);

        await waitFor(() => expect(assetsAsideCardSpy).toHaveBeenCalled());
        expect(getWorkspaceAssetsSpy).not.toHaveBeenCalled();
    });

    it('hands the active option to the aside', async () => {
        const { component, daoAddress } = createTestComponent(
            undefined,
            ({ daoAddress: address }) => ({
                accountId: `ethereum-sepolia-${address}`,
                activeOption: buildDaoOption(address),
                isAllAccounts: false,
            }),
        );
        render(component);

        await waitFor(() =>
            expect(assetsAsideCardSpy).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    activeOption: buildDaoOption(daoAddress),
                }),
                undefined,
            ),
        );
    });

    it('hands the totals of the selection to the aside', async () => {
        const { component } = createTestComponent();
        render(component);

        await waitFor(() =>
            expect(assetsAsideCardSpy).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    metadata: expect.objectContaining({
                        totalAmountUsd: '1234',
                        totalRecords: 7,
                    }),
                }),
                undefined,
            ),
        );
    });

    const mockNoAssets = () =>
        getWorkspaceAssetsSpy.mockResolvedValue({
            data: [],
            metadata: {
                page: 1,
                pageSize: 20,
                totalPages: 0,
                totalRecords: 0,
                totalAmountUsd: '0',
            },
            coverage: [],
            partial: false,
        });

    it('offers the large deposit empty state of a single account, opening its Deposit dialog', async () => {
        mockNoAssets();
        const { component, safeAddress } = createTestComponent(
            undefined,
            ({ safeAddress: address }) => ({
                accountId: `ethereum-sepolia-${address}`,
                activeOption: buildSafeOption(address),
                isAllAccounts: false,
            }),
        );
        render(component);

        expect(
            await screen.findByText(/useDepositAction\.emptyState\.heading$/),
        ).toBeInTheDocument();
        await userEvent.click(
            screen.getByRole('button', { name: /useDepositAction\.label$/ }),
        );
        expect(open).toHaveBeenCalledWith(FinanceDialogId.DEPOSIT, {
            params: {
                network: Network.ETHEREUM_SEPOLIA,
                address: safeAddress,
                name: 'Treasury Safe',
                avatar: safeWallet.src,
            },
        });
    });

    it('offers no deposit on "All accounts", which has no single account to deposit to', async () => {
        mockNoAssets();
        const { component } = createTestComponent();
        render(component);

        expect(
            await screen.findByText(/workspaceAssetList\.emptyState\.heading$/),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: /useDepositAction\.label$/ }),
        ).not.toBeInTheDocument();
    });

    // There is nothing to list for an account the lookup cannot place, so the page says what the account is instead.
    it('renders the state of an external account the lookup cannot place, without a retry', async () => {
        const externalAccountId = `ethereum-sepolia-${nextAddresses().daoAddress}`;
        const { component } = createTestComponent(undefined, () => ({
            accountId: externalAccountId,
            activeOption: {
                id: externalAccountId,
                label: '0x…',
                isAllAccounts: false,
                isExternal: true,
                accountState: WorkspaceAccountState.UNAVAILABLE,
            },
            isAllAccounts: false,
            isPending: false,
        }));
        render(component);

        expect(
            await screen.findByText(/unavailable\.heading$/),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: /unavailable\.action$/ }),
        ).not.toBeInTheDocument();
        expect(assetsAsideCardSpy).not.toHaveBeenCalled();
        expect(getWorkspaceAssetsSpy).not.toHaveBeenCalled();
    });
});
