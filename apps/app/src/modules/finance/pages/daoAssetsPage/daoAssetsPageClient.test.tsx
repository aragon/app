import type { IDataListContainerState } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import * as financeService from '@/modules/finance/api/financeService';
import { AssetList } from '@/modules/finance/components/assetList';
import * as daoService from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { FeatureFlagsProvider } from '@/shared/components/featureFlagsProvider';
import type { FeatureFlagSnapshot } from '@/shared/featureFlags';
import * as useDaoFilterUrlParam from '@/shared/hooks/useDaoFilterUrlParam';
import {
    generateDao,
    generateDialogContext,
    generateLinkedAccount,
    generateReactQueryResultSuccess,
    ReactQueryWrapper,
} from '@/shared/testUtils';
import { FinanceDialogId } from '../../constants/financeDialogId';
import {
    DaoAssetsPageClient,
    type IDaoAssetsPageClientProps,
} from './daoAssetsPageClient';

jest.mock('@/modules/finance/components/assetList', () => ({
    AssetList: {
        Container: jest.fn(() => <div data-testid="asset-list" />),
    },
}));

jest.mock('@/modules/finance/components/allAssetsStats', () => ({
    AllAssetsStats: jest.fn(() => <div data-testid="all-assets-stats" />),
}));

jest.mock('@/modules/finance/components/daoInfoAside', () => ({
    DaoInfoAside: jest.fn(() => <div data-testid="dao-info-aside" />),
}));

describe('<DaoAssetsPageClient /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useDaoFilterUrlParamSpy = jest.spyOn(
        useDaoFilterUrlParam,
        'useDaoFilterUrlParam',
    );
    const useAssetListSpy = jest.spyOn(financeService, 'useAssetList');
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const open = jest.fn();

    // Empty state the page hands to the asset list on its last render.
    const getListEmptyState = () =>
        jest.mocked(AssetList.Container).mock.lastCall?.[0].emptyState as
            | IDataListContainerState
            | undefined;

    const featureFlagSnapshot: FeatureFlagSnapshot[] = [
        {
            key: 'debugPanel',
            name: 'Debug panel',
            description: '',
            enabled: false,
        },
        {
            key: 'linkedAccount',
            name: 'Linked account support',
            description: '',
            enabled: true,
        },
    ];

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({ linkedAccounts: [] }),
            }),
        );
        useDaoFilterUrlParamSpy.mockReturnValue({
            activeOption: {
                id: 'all',
                label: 'All assets',
                daoId: 'test-id',
                isAll: true,
                isParent: false,
            },
            setActiveOption: jest.fn(),
            options: [
                {
                    id: 'all',
                    label: 'All assets',
                    daoId: 'test-id',
                    isAll: true,
                    isParent: false,
                },
                {
                    id: 'test-id',
                    label: 'Parent DAO',
                    daoId: 'test-id',
                    isAll: false,
                    isParent: true,
                    onlyParent: true,
                },
            ],
        });
        useAssetListSpy.mockReturnValue({
            data: undefined,
            status: 'success',
            fetchStatus: 'idle',
            isFetchingNextPage: false,
            fetchNextPage: jest.fn(),
        } as unknown as ReturnType<typeof financeService.useAssetList>);
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useDaoFilterUrlParamSpy.mockReset();
        useAssetListSpy.mockReset();
        useDialogContextSpy.mockReset();
        open.mockReset();
        jest.mocked(AssetList.Container).mockClear();
    });

    const createTestComponent = (
        props?: Partial<IDaoAssetsPageClientProps>,
    ) => {
        const completeProps: IDaoAssetsPageClientProps = {
            id: 'test-id',
            initialParams: { queryParams: { daoId: 'test-id' } },
            ...props,
        };

        return (
            <FeatureFlagsProvider initialSnapshot={featureFlagSnapshot}>
                <DaoAssetsPageClient {...completeProps} />
            </FeatureFlagsProvider>
        );
    };

    it('fetches the DAO with the provided id prop', () => {
        const id = 'new-test-id';
        render(createTestComponent({ id }), { wrapper: ReactQueryWrapper });
        expect(useDaoSpy).toHaveBeenCalledWith(
            expect.objectContaining({ urlParams: { id } }),
        );
    });

    it('renders AllAssetsStats when "All" tab is selected', () => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({ linkedAccounts: [] }),
            }),
        );
        render(createTestComponent(), { wrapper: ReactQueryWrapper });

        expect(
            screen.getByText(/daoAssetsPage.main.title/),
        ).toBeInTheDocument();
        expect(screen.getByTestId('asset-list')).toBeInTheDocument();
        expect(screen.getByTestId('all-assets-stats')).toBeInTheDocument();
        expect(screen.queryByTestId('dao-info-aside')).not.toBeInTheDocument();
    });

    it('renders AllAssetsStats only when "All" tab is selected and DAO has linked accounts', () => {
        const linkedAccounts = [
            generateLinkedAccount({ address: '0x123' }),
            generateLinkedAccount({ address: '0x456' }),
        ];
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({ linkedAccounts }),
            }),
        );
        useDaoFilterUrlParamSpy.mockReturnValue({
            activeOption: {
                id: 'all',
                label: 'All assets',
                daoId: 'test-id',
                isAll: true,
                isParent: false,
            },
            setActiveOption: jest.fn(),
            options: [
                {
                    id: 'all',
                    label: 'All assets',
                    daoId: 'test-id',
                    isAll: true,
                    isParent: false,
                },
                {
                    id: 'test-id',
                    label: 'Parent DAO',
                    daoId: 'test-id',
                    isAll: false,
                    isParent: true,
                    onlyParent: true,
                },
                {
                    id: linkedAccounts[0].id,
                    label: linkedAccounts[0].name,
                    daoId: linkedAccounts[0].id,
                    isAll: false,
                    isParent: false,
                },
                {
                    id: linkedAccounts[1].id,
                    label: linkedAccounts[1].name,
                    daoId: linkedAccounts[1].id,
                    isAll: false,
                    isParent: false,
                },
            ],
        });
        render(createTestComponent(), { wrapper: ReactQueryWrapper });

        expect(
            screen.getByText(/daoAssetsPage.main.title/),
        ).toBeInTheDocument();
        expect(screen.getByTestId('asset-list')).toBeInTheDocument();
        expect(screen.getByTestId('all-assets-stats')).toBeInTheDocument();
        expect(
            screen.queryByTestId('finance-details-list'),
        ).not.toBeInTheDocument();
    });

    it('renders DaoInfoAside when a specific linked account tab is selected', () => {
        const linkedAccounts = [
            generateLinkedAccount({ address: '0x123' }),
            generateLinkedAccount({ address: '0x456' }),
        ];
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({ linkedAccounts }),
            }),
        );
        const selectedOption = {
            id: linkedAccounts[0].id,
            label: linkedAccounts[0].name,
            daoId: linkedAccounts[0].id,
            isAll: false,
            isParent: false,
        };
        useDaoFilterUrlParamSpy.mockReturnValue({
            activeOption: selectedOption,
            setActiveOption: jest.fn(),
            options: [
                {
                    id: 'all',
                    label: 'All assets',
                    daoId: 'test-id',
                    isAll: true,
                    isParent: false,
                },
                selectedOption,
            ],
        });
        render(createTestComponent(), { wrapper: ReactQueryWrapper });

        expect(
            screen.getByText(/daoAssetsPage.main.title/),
        ).toBeInTheDocument();
        expect(screen.getByTestId('asset-list')).toBeInTheDocument();
        expect(screen.getByTestId('dao-info-aside')).toBeInTheDocument();
        expect(
            screen.queryByTestId('all-assets-stats'),
        ).not.toBeInTheDocument();
    });

    it('gives the list of the DAO the large deposit empty state, opening the Deposit dialog of the DAO', () => {
        const dao = generateDao({
            id: 'test-id',
            name: 'My DAO',
            linkedAccounts: [],
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        const parentOption = {
            id: 'test-id',
            label: 'My DAO',
            daoId: 'test-id',
            isAll: false,
            isParent: true,
        };
        useDaoFilterUrlParamSpy.mockReturnValue({
            activeOption: parentOption,
            setActiveOption: jest.fn(),
            options: [parentOption],
        });
        render(createTestComponent(), { wrapper: ReactQueryWrapper });

        const emptyState = getListEmptyState();
        expect(emptyState).toEqual(
            expect.objectContaining({
                heading: 'app.finance.useDepositAction.emptyState.heading',
                isStacked: true,
            }),
        );
        // The action ignores its event.
        emptyState?.secondaryButton?.onClick?.({} as never);
        expect(open).toHaveBeenCalledWith(FinanceDialogId.DEPOSIT, {
            params: {
                network: dao.network,
                address: dao.address,
                name: 'My DAO',
                avatar: undefined,
            },
        });
    });

    it('deposits to the linked account when its tab is selected', () => {
        const linkedAccount = generateLinkedAccount({
            id: 'polygon-mainnet-0x456',
            address: '0x456',
            name: 'Treasury',
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({
                    id: 'test-id',
                    linkedAccounts: [linkedAccount],
                }),
            }),
        );
        const selectedOption = {
            id: linkedAccount.id,
            label: linkedAccount.name,
            daoId: linkedAccount.id,
            isAll: false,
            isParent: false,
        };
        useDaoFilterUrlParamSpy.mockReturnValue({
            activeOption: selectedOption,
            setActiveOption: jest.fn(),
            options: [selectedOption],
        });
        render(createTestComponent(), { wrapper: ReactQueryWrapper });

        getListEmptyState()?.secondaryButton?.onClick?.({} as never);
        expect(open).toHaveBeenCalledWith(FinanceDialogId.DEPOSIT, {
            params: {
                network: linkedAccount.network,
                address: '0x456',
                name: 'Treasury',
                avatar: undefined,
            },
        });
    });

    it('keeps the default empty state on "All", which sums the DAO and its linked accounts', () => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({
                    id: 'test-id',
                    linkedAccounts: [generateLinkedAccount()],
                }),
            }),
        );
        render(createTestComponent(), { wrapper: ReactQueryWrapper });

        expect(AssetList.Container).toHaveBeenCalled();
        expect(getListEmptyState()).toBeUndefined();
    });
});
