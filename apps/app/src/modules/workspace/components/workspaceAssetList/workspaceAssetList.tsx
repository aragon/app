'use client';

import {
    AlertCard,
    AlertInline,
    AssetDataListItem,
    DataListContainer,
    DataListPagination,
    DataListRoot,
    type IDataListContainerState,
} from '@aragon/gov-ui-kit';
import { useEffect } from 'react';
import { AssetList } from '@/modules/finance/components/assetList';
import { useTranslations } from '@/shared/components/translationsProvider';
import {
    type IGetWorkspaceAssetListParams,
    type IWorkspaceAccountRef,
    WorkspaceQueryServiceKey,
} from '../../api/workspaceQueryService';
import { useWorkspaceAssetListData } from '../../hooks/useWorkspaceAssetListData';
import { useWorkspaceSyncingSafes } from '../../hooks/useWorkspaceSyncingSafes';

/**
 * Parameters of the list's query. Exposed so other components can read the list's first page, and the totals it
 * carries, under the same query key, which adds no request of their own.
 */
export const buildWorkspaceAssetListParams = (
    accounts: IWorkspaceAccountRef[],
    pageSize: number,
): IGetWorkspaceAssetListParams => ({
    body: { accounts, pagination: { pageSize } },
});

export interface IWorkspaceAssetListProps {
    /**
     * Accounts to aggregate the assets of.
     */
    accounts: IWorkspaceAccountRef[];
    /**
     * Number of assets to read per page.
     */
    pageSize: number;
    /**
     * Keeps the list in its loading state while the accounts are still being resolved.
     */
    isPending?: boolean;
    /**
     * Hides the pagination of the list, e.g. on a dashboard that previews the list and links to its page.
     */
    hidePagination?: boolean;
    /**
     * Empty state replacing the default one of the list, also while the totals are unknown (an account could not be
     * read, or an `unverified` account returned no row); the warning about unread accounts still shows above it.
     */
    emptyState?: IDataListContainerState;
    /**
     * Callback called with the total number of assets of the list, undefined while it is not known.
     */
    onItemsCountChange?: (itemsCount?: number) => void;
}

/**
 * Aggregated asset list of a workspace, laid out like `AssetList.Default` of the DAO pages and reusing its row: a
 * workspace asset satisfies `IAsset`, because the backend projects the same nested token.
 */
export const WorkspaceAssetList: React.FC<IWorkspaceAssetListProps> = (
    props,
) => {
    const {
        accounts,
        pageSize,
        isPending,
        hidePagination,
        emptyState: emptyStateProp,
        onItemsCountChange,
    } = props;

    const { t } = useTranslations();

    const isSingleAccount = accounts.length === 1;

    // A Safe being synced has no rows yet: say they are on the way, and read the list again until they arrive.
    const { isSyncing, isDelayed, refetchInterval } = useWorkspaceSyncingSafes(
        accounts,
        WorkspaceQueryServiceKey.ASSET_LIST,
    );

    const {
        onLoadMore,
        assetList,
        state,
        itemsCount,
        unavailableAccounts,
        emptyState,
        errorState,
    } = useWorkspaceAssetListData(
        buildWorkspaceAssetListParams(accounts, pageSize),
        { enabled: accounts.length > 0, isSingleAccount, refetchInterval },
    );

    useEffect(() => {
        onItemsCountChange?.(itemsCount);
    }, [itemsCount, onItemsCountChange]);

    // A selection with no account keeps the query disabled, and a disabled query reads as pending, which would
    // otherwise leave the list loading forever instead of showing its empty state.
    const listState = () => {
        if (isPending) {
            return 'initialLoading';
        }

        return accounts.length > 0 ? state : 'idle';
    };

    return (
        <div className="flex flex-col gap-group-stepped">
            {isSyncing && (
                <AlertInline
                    message={t(
                        `app.workspace.workspaceAssetList.syncing.${isDelayed ? 'delayedDescription' : 'description'}${isSingleAccount ? 'Single' : ''}`,
                    )}
                    variant="info"
                />
            )}
            {unavailableAccounts.length > 0 && (
                <AlertCard
                    message={t(
                        'app.workspace.workspaceAssetList.unavailable.title',
                    )}
                    variant="warning"
                >
                    {/* A single-account view is the account, so counting "1 of the accounts" would only raise
                        the question of which one. */}
                    {isSingleAccount
                        ? t(
                              'app.workspace.workspaceAssetList.unavailable.descriptionSingle',
                          )
                        : t(
                              'app.workspace.workspaceAssetList.unavailable.description',
                              { count: unavailableAccounts.length },
                          )}
                </AlertCard>
            )}
            <DataListRoot
                entityLabel={t('app.workspace.workspaceAssetList.entity')}
                itemsCount={itemsCount}
                onLoadMore={onLoadMore}
                pageSize={pageSize}
                state={listState()}
            >
                <DataListContainer
                    emptyState={emptyStateProp ?? emptyState}
                    errorState={errorState}
                    SkeletonElement={AssetDataListItem.Skeleton}
                >
                    {assetList.map((asset) => (
                        <AssetList.Item
                            asset={asset}
                            key={`${asset.network}-${asset.tokenAddress}`}
                        />
                    ))}
                </DataListContainer>
                {!hidePagination && <DataListPagination />}
            </DataListRoot>
        </div>
    );
};
