import { renderHook } from '@testing-library/react';
import type { IWorkspaceAssetListMetadata } from '../../api/workspaceQueryService';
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
