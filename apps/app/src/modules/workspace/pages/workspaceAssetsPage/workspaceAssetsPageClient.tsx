'use client';

import { IconType } from '@aragon/gov-ui-kit';
import safeWallet from '@/assets/images/safeWallet.png';
import { useCurrentWorkspace } from '@/modules/addressBook/hooks/useCurrentWorkspace';
import { FinanceDialogId } from '@/modules/finance/constants/financeDialogId';
import type { IDepositDialogParams } from '@/modules/finance/dialogs/depositDialog';
import { useDepositAction } from '@/modules/finance/hooks/useDepositAction';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { type IPageMainAction, Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { WorkspaceAccountStateCard } from '../../components/workspaceAccountStateCard';
import { WorkspaceAssetList } from '../../components/workspaceAssetList';
import { WorkspaceAssetsAsideCard } from '../../components/workspaceAssetsAsideCard';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import type { IWorkspaceSelectAccountDialogParams } from '../../dialogs/workspaceSelectAccountDialog';
import { useWorkspaceAccountOptions } from '../../hooks/useWorkspaceAccountOptions';
import { useWorkspaceAssetListData } from '../../hooks/useWorkspaceAssetListData';
import { useWorkspaceCreateTransactionAction } from '../../hooks/useWorkspaceCreateTransactionAction';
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
 *
 * The header sends assets from an account in view, through its create flow opened with a transfer, and receives
 * assets on one, through its Deposit dialog. Both ask which account first when several are in view.
 */
export const WorkspaceAssetsPageClient: React.FC<
    IWorkspaceAssetsPageClientProps
> = (props) => {
    const { pageSize } = props;

    const { t } = useTranslations();
    const { open } = useDialogContext();

    // Every account of the workspace, or just the one the scope names, held by the workspace or not.
    const { options, activeOption, scopedAccounts, isPending } =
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

    // The registry stores no avatar for a DAO account, so it comes from the DAO, cached app-wide.
    const { daos } = useWorkspaceDaos(scopedAccounts);
    // A Safe's avatar is the one your workspace keeps for it.
    const aliases = useCurrentWorkspace()?.aliases;

    // The Deposit dialog of an account in view, named as the account selector names it.
    const getDepositParams = (
        account: IWorkspaceAccount,
    ): IDepositDialogParams => ({
        network: account.network,
        address: account.address,
        name:
            options.find((option) => option.account?.id === account.id)
                ?.label ?? account.address,
        avatar:
            account.type === WorkspaceAccountType.DAO
                ? ipfsUtils.cidToSrc(daos[account.id]?.avatar)
                : (ipfsUtils.cidToSrc(
                      workspaceAliasUtils.find(
                          aliases,
                          account.address,
                          account.network,
                      )?.avatar,
                  ) ?? safeWallet.src),
    });

    // A single account in view takes deposits; several would need to pick one first, so the list keeps its default
    // empty state then.
    const singleAccount =
        scopedAccounts.length === 1 ? scopedAccounts[0] : undefined;
    const depositAction = useDepositAction(
        singleAccount == null ? undefined : getDepositParams(singleAccount),
        { isStacked: true },
    );

    const createTransactionAction = useWorkspaceCreateTransactionAction({
        accounts: scopedAccounts,
        selectedAccount: activeOption?.account,
        actionsPreset: 'transfer',
    });
    const sendAction: IPageMainAction | undefined =
        createTransactionAction == null
            ? undefined
            : {
                  ...createTransactionAction,
                  label: t('app.workspace.workspaceAssetsPage.main.send'),
                  variant: 'secondary',
                  iconLeft: IconType.WITHDRAW,
              };

    // The account picked opens its Deposit dialog in place of the selection.
    const openReceiveAccountSelection = () => {
        const params: IWorkspaceSelectAccountDialogParams = {
            accounts: scopedAccounts,
            onAccountSelected: (account) =>
                open(FinanceDialogId.DEPOSIT, {
                    params: getDepositParams(account),
                }),
            variant: 'receive',
        };
        open(WorkspaceDialogId.SELECT_ACCOUNT, { params });
    };

    const receiveAction: IPageMainAction | undefined =
        scopedAccounts.length === 0
            ? undefined
            : {
                  label: t('app.workspace.workspaceAssetsPage.main.receive'),
                  variant: 'secondary',
                  iconLeft: IconType.DEPOSIT,
                  onClick:
                      depositAction?.action.onClick ??
                      openReceiveAccountSelection,
              };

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
                actions={[sendAction, receiveAction].filter(
                    (action) => action != null,
                )}
                title={t('app.workspace.workspaceAssetsPage.main.title')}
            >
                <WorkspaceAssetList
                    accounts={accountsToDisplay}
                    emptyState={depositAction?.emptyState}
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
