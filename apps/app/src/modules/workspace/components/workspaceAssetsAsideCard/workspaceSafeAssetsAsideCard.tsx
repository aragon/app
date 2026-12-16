'use client';

import {
    type IWorkspaceAssetListMetadata,
    WorkspaceQueryServiceKey,
} from '../../api/workspaceQueryService';
import type { IWorkspaceAccount } from '../../api/workspaceService';
import { useWorkspaceAssetStats } from '../../hooks/useWorkspaceAssetStats';
import { useWorkspaceSyncingSafes } from '../../hooks/useWorkspaceSyncingSafes';
import { WorkspaceSafeAsideCard } from '../workspaceSafeAsideCard';

export interface IWorkspaceSafeAssetsAsideCardProps {
    /**
     * Safe account selected on the page.
     */
    account: IWorkspaceAccount;
    /**
     * Label of the account, used as the title of the card.
     */
    label: string;
    /**
     * Totals of the selection, as reported by the workspace asset list endpoint.
     */
    metadata?: IWorkspaceAssetListMetadata;
}

/**
 * Assets aside card of a Safe account of a workspace: the Safe card fed with the asset stats of that single account.
 * While the Safe is being synced its totals are not known yet, so they read as unknown rather than as zero.
 */
export const WorkspaceSafeAssetsAsideCard: React.FC<
    IWorkspaceSafeAssetsAsideCardProps
> = (props) => {
    const { account, label, metadata } = props;

    const { isSyncing } = useWorkspaceSyncingSafes(
        [account],
        WorkspaceQueryServiceKey.ASSET_LIST,
    );
    const { stats } = useWorkspaceAssetStats(isSyncing ? undefined : metadata);

    return (
        <WorkspaceSafeAsideCard account={account} stats={stats} title={label} />
    );
};
