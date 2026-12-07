'use client';

import safeWallet from '@/assets/images/safeWallet.png';
import { useCurrentWorkspace } from '@/modules/addressBook/hooks/useCurrentWorkspace';
import { useDepositAction } from '@/modules/finance/hooks/useDepositAction';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { WorkspaceAccountStateCard } from '../../components/workspaceAccountStateCard';
import { WorkspaceAssetList } from '../../components/workspaceAssetList';
import { WorkspaceAssetsAsideCard } from '../../components/workspaceAssetsAsideCard';
import { useWorkspaceAccountOptions } from '../../hooks/useWorkspaceAccountOptions';
import { useWorkspaceAssetListData } from '../../hooks/useWorkspaceAssetListData';
import { useWorkspaceDaos } from '../../hooks/useWorkspaceDaos';
import { workspaceAliasUtils } from '../../utils/workspaceAliasUtils';

export interface IWorkspaceAssetsPageClientProps {
    /**
     * Number of assets to read per page.
     */
    pageSize: number;
}

/**
 * Assets of a workspace, scoped to the selection (`scope`).
 *
 * Every scope reads the workspace query API, the aggregated one over all accounts and an account over just that
 * one. Going through the same endpoint throughout keeps the accounts summing to the aggregated view, since both
 * come out of the same aggregation.
 */
export const WorkspaceAssetsPageClient: React.FC<
    IWorkspaceAssetsPageClientProps
> = (props) => {
    const { pageSize } = props;

    const { t } = useTranslations();

    // Every account of the workspace, or just the one the scope names, held by the workspace or not.
    const { activeOption, scopedAccounts, isPending } =
        useWorkspaceAccountOptions();

    // An account the workspace does not hold that the lookup could not place as a DAO or a Safe: there is nothing to
    // list, so the page says what the account is instead of an empty list.
    const isUnresolvedExternal =
        activeOption?.isExternal === true &&
        activeOption.account == null &&
        !isPending;

    const accountsToDisplay = scopedAccounts.map(({ network, address }) => ({
        network,
        address,
    }));

    // Totals of the selection. Shares its key with the list's own query, so this adds no extra request.
    const { metadata } = useWorkspaceAssetListData(
        { body: { accounts: accountsToDisplay, pagination: { pageSize } } },
        { enabled: accountsToDisplay.length > 0 },
    );

    // A single account takes deposits; "All accounts" would need to pick one first, so it keeps the default state.
    const account = activeOption?.isAllAccounts
        ? undefined
        : activeOption?.account;
    // The registry stores no avatar for a DAO account, so it comes from the DAO, cached app-wide.
    const { daos } = useWorkspaceDaos(account == null ? [] : [account]);
    // A Safe's avatar is the one your workspace keeps for it.
    const safeAvatar = workspaceAliasUtils.find(
        useCurrentWorkspace()?.aliases,
        account?.address,
        account?.network,
    )?.avatar;
    const assetsEmptyState = useDepositAction(
        account == null
            ? undefined
            : {
                  network: account.network,
                  address: account.address,
                  name: activeOption?.label ?? account.address,
                  avatar:
                      account.type === WorkspaceAccountType.DAO
                          ? ipfsUtils.cidToSrc(daos[account.id]?.avatar)
                          : (ipfsUtils.cidToSrc(safeAvatar) ?? safeWallet.src),
              },
        { isStacked: true },
    )?.emptyState;

    if (isUnresolvedExternal) {
        return (
            <Page.Content>
                <Page.Main
                    title={t('app.workspace.workspaceAssetsPage.main.title')}
                >
                    <WorkspaceAccountStateCard
                        accountState={activeOption.accountState}
                    />
                </Page.Main>
            </Page.Content>
        );
    }

    return (
        <Page.Content>
            <Page.Main
                title={t('app.workspace.workspaceAssetsPage.main.title')}
            >
                <WorkspaceAssetList
                    accounts={accountsToDisplay}
                    emptyState={assetsEmptyState}
                    isPending={isPending}
                    pageSize={pageSize}
                />
            </Page.Main>
            <Page.Aside>
                <WorkspaceAssetsAsideCard
                    activeOption={activeOption}
                    metadata={metadata}
                />
            </Page.Aside>
        </Page.Content>
    );
};
