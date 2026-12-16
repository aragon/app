import { renderHook } from '@testing-library/react';
import { Network } from '@/shared/api/daoService';
import {
    type IWorkspaceAssetListMetadata,
    type IWorkspaceCoverage,
    WorkspaceCoverageSource,
    WorkspaceCoverageStatus,
} from '../../api/workspaceQueryService';
import { useWorkspaceAssetStats } from './useWorkspaceAssetStats';

describe('useWorkspaceAssetStats hook', () => {
    const buildMetadata = (
        metadata?: Partial<IWorkspaceAssetListMetadata>,
    ): IWorkspaceAssetListMetadata => ({
        page: 1,
        pageSize: 20,
        totalPages: 1,
        totalRecords: 12,
        totalAmountUsd: '14350000',
        ...metadata,
    });

    it('formats the total value short, with no currency suffix', () => {
        const { result } = renderHook(() =>
            useWorkspaceAssetStats(buildMetadata()),
        );

        expect(result.current.totalValue).toEqual('$14.35M');
    });

    it('returns a dash as total value while the metadata is unknown', () => {
        const { result } = renderHook(() => useWorkspaceAssetStats());

        expect(result.current.totalValue).toEqual('-');
        expect(result.current.stats.map(({ value }) => value)).toEqual([
            '-',
            '-',
        ]);
    });

    it('returns a dash as total value when the coverage says the total is not known', () => {
        const coverage: IWorkspaceCoverage[] = [
            {
                account: {
                    network: Network.ETHEREUM_SEPOLIA,
                    address: '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
                },
                resource: 'assets',
                source: WorkspaceCoverageSource.INDEX,
                status: WorkspaceCoverageStatus.UNVERIFIED,
            },
        ];
        const { result } = renderHook(() =>
            useWorkspaceAssetStats(
                buildMetadata({ totalRecords: 0, totalAmountUsd: '0' }),
                coverage,
            ),
        );

        expect(result.current.totalValue).toEqual('-');
    });

    it('returns the total value when the coverage says the total is known', () => {
        const { result } = renderHook(() =>
            useWorkspaceAssetStats(buildMetadata(), []),
        );

        expect(result.current.totalValue).toEqual('$14.35M');
    });

    it('returns the total value and token stats, adding the hidden spam when any', () => {
        const { result } = renderHook(() =>
            useWorkspaceAssetStats(buildMetadata({ spamCount: 3 })),
        );

        expect(result.current.stats).toEqual([
            {
                label: expect.stringMatching(
                    /workspaceAllAssetsAsideCard\.totalValue$/,
                ),
                value: '$14.35M',
            },
            {
                label: expect.stringMatching(
                    /workspaceAllAssetsAsideCard\.tokens$/,
                ),
                value: '12',
            },
            {
                label: expect.stringMatching(
                    /workspaceAllAssetsAsideCard\.hiddenSpam$/,
                ),
                value: '3',
            },
        ]);
    });
});
