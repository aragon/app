import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import {
    AssetList,
    type IAssetListDefaultProps,
} from '@/modules/finance/components/assetList';
import * as useAssetListData from '@/modules/finance/hooks/useAssetListData/useAssetListData';
import { generateAsset, generateToken } from '@/modules/finance/testUtils';

describe('<AssetListDefault /> component', () => {
    const useAssetListDataSpy = jest.spyOn(
        useAssetListData,
        'useAssetListData',
    );

    beforeEach(() => {
        useAssetListDataSpy.mockReturnValue({
            assetList: [],
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: 0,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });
    });

    afterEach(() => {
        useAssetListDataSpy.mockReset();
    });

    const createTestComponent = (props?: Partial<IAssetListDefaultProps>) => {
        const completeProps: IAssetListDefaultProps = {
            initialParams: { queryParams: { daoId: 'test-dao' } },
            ...props,
        };

        return (
            <GukModulesProvider>
                <AssetList.Default {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('renders the asset list with multiple items when data is available', () => {
        const assets = [
            generateAsset({
                token: generateToken({ address: '0x123', symbol: 'ABC' }),
                amount: '1.23',
            }),
            generateAsset({
                token: generateToken({ address: '0x456', symbol: 'DEF' }),
                amount: '987654321.987654',
            }),
        ];
        useAssetListDataSpy.mockReturnValue({
            onLoadMore: jest.fn(),
            assetList: assets.map((a) => ({ ...a, amount: a.amount ?? '0' })),
            state: 'idle' as const,
            pageSize: 10,
            itemsCount: 2,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });

        render(createTestComponent());

        expect(screen.getByText('1.23 ABC')).toBeInTheDocument();
        expect(screen.getByText('987.65M DEF')).toBeInTheDocument();
    });

    it('does not render the data-list pagination when hidePagination is set to true', () => {
        const hidePagination = true;
        useAssetListDataSpy.mockReturnValue({
            assetList: [{ ...generateAsset({ amount: '1' }), amount: '1' }],
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: 0,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });
        render(createTestComponent({ hidePagination }));
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    it('renders the children property', () => {
        const children = 'test-children';
        render(createTestComponent({ children }));
        expect(screen.getByText(children)).toBeInTheDocument();
    });

    it('renders the default empty state when the list is empty', () => {
        useAssetListDataSpy.mockReturnValue({
            assetList: [],
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: 0,
            emptyState: { heading: 'default-empty', description: '' },
            errorState: { heading: '', description: '' },
        });
        render(createTestComponent());
        expect(screen.getByText('default-empty')).toBeInTheDocument();
    });

    it('renders the empty state property in place of the default one', () => {
        const emptyState = {
            heading: 'custom-empty',
            objectIllustration: { object: 'WALLET' as const },
        };
        render(createTestComponent({ emptyState }));
        expect(screen.getByText('custom-empty')).toBeInTheDocument();
    });

    it('calls onItemsCountChange with the total number of assets', () => {
        const onItemsCountChange = jest.fn();
        useAssetListDataSpy.mockReturnValue({
            assetList: [],
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: 7,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });
        render(createTestComponent({ onItemsCountChange }));
        expect(onItemsCountChange).toHaveBeenLastCalledWith(7);
    });
});
