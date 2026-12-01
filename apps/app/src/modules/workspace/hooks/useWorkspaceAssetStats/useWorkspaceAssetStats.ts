'use client';

import { formatterUtils, NumberFormat } from '@aragon/gov-ui-kit';
import type { IStatCardProps } from '@/shared/components/statCard';
import { useTranslations } from '@/shared/components/translationsProvider';
import type { IWorkspaceAssetListMetadata } from '../../api/workspaceQueryService';

export interface IUseWorkspaceAssetStatsResult {
    /**
     * Total value of the selection in USD, formatted short ("$14.35M"), "-" while unknown.
     */
    totalValue: string;
    /**
     * Stats of the selection: total value, tokens and hidden spam when any.
     */
    stats: IStatCardProps[];
}

/**
 * Asset stats of a selection, shared by the aside cards of the workspace assets page and the header of the workspace
 * overview.
 */
export const useWorkspaceAssetStats = (
    metadata?: IWorkspaceAssetListMetadata,
): IUseWorkspaceAssetStatsResult => {
    const { t } = useTranslations();

    const formatCount = (value?: number) =>
        value != null
            ? (formatterUtils.formatNumber(value, {
                  format: NumberFormat.GENERIC_SHORT,
              }) ?? '-')
            : '-';

    const { totalAmountUsd, totalRecords, spamCount } = metadata ?? {};

    const totalValue =
        totalAmountUsd != null
            ? (formatterUtils.formatNumber(totalAmountUsd, {
                  format: NumberFormat.FIAT_TOTAL_SHORT,
              }) ?? '-')
            : '-';

    const stats = [
        {
            label: t('app.workspace.workspaceAllAssetsAsideCard.totalValue'),
            value: totalValue,
        },
        {
            label: t('app.workspace.workspaceAllAssetsAsideCard.tokens'),
            value: formatCount(totalRecords),
        },
    ];

    if (spamCount != null && spamCount > 0) {
        stats.push({
            label: t('app.workspace.workspaceAllAssetsAsideCard.hiddenSpam'),
            value: formatCount(spamCount),
        });
    }

    return { totalValue, stats };
};
