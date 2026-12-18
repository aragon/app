'use client';

import { TelegramSubscriptionCard } from '@/modules/dashboard/components/telegramSubscriptionCard';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { WorkspaceAccountStateCard } from '../../components/workspaceAccountStateCard';
import { WorkspaceProposalList } from '../../components/workspaceProposalList';
import { WorkspaceProposalsAsideCard } from '../../components/workspaceProposalsAsideCard';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import type { IWorkspaceSelectAccountDialogParams } from '../../dialogs/workspaceSelectAccountDialog';
import { useWorkspaceAccountOptions } from '../../hooks/useWorkspaceAccountOptions';
import { useWorkspaceCreateProposalFlow } from '../../hooks/useWorkspaceCreateProposalFlow';
import { useWorkspaceProposalTabs } from '../../hooks/useWorkspaceProposalTabs';

export interface IWorkspaceProposalsPageClientProps {
    /**
     * Number of proposals to read per page.
     */
    pageSize: number;
}

/**
 * Proposals of a workspace, scoped to the selection (`scope`), laid out like the DAO proposals page.
 *
 * One page serves both scopes, as the assets and transactions pages do: every scope reads the same workspace
 * proposals endpoint, so a single account sums into the aggregated view.
 * The plugin tabs and the aside card follow from that selection on their own.
 *
 * A Safe never reaches this client on an account-scoped route (`WorkspaceProposalsPage` guards it), so the DAO
 * narrowing below only sees a DAO or the aggregated selection.
 *
 * The guard only places the account on the server; an account the workspace does not hold is still resolved
 * on the client, so the list loads until that lookup settles, and a lookup that cannot place the account renders
 * its state instead of an empty list, as on the assets and transactions pages.
 */
export const WorkspaceProposalsPageClient: React.FC<
    IWorkspaceProposalsPageClientProps
> = (props) => {
    const { pageSize } = props;

    const { t } = useTranslations();
    const { open } = useDialogContext();
    const openCreateProposalFlow = useWorkspaceCreateProposalFlow();

    // `scopedAccounts` holds every account of the workspace, or just the one the scope names, held by the workspace
    // or not. `activeOption` resolves the scope by network and address, so any casing of the ID lands on it.
    const {
        activeOption,
        scopedAccounts,
        isPending: isScopePending,
    } = useWorkspaceAccountOptions();

    // An account the workspace does not hold that the lookup could not place as a DAO or a Safe: there is nothing to
    // list, so the page says what the account is instead of an empty list.
    const isUnresolvedExternal =
        activeOption?.isExternal === true &&
        activeOption.account == null &&
        !isScopePending;

    // Only DAO accounts have proposals.
    const accountsToDisplay = scopedAccounts.filter(
        (account: IWorkspaceAccount) =>
            account.type === WorkspaceAccountType.DAO,
    );

    const scopedAccount =
        activeOption?.isAllAccounts === false
            ? accountsToDisplay[0]
            : undefined;

    // The single reader of the selection: the list renders the tabs and owns the URL parameter, while the aside
    // card is handed the selected tab from here, so the two cannot describe different tabs.
    const { activeTab } = useWorkspaceProposalTabs({
        accounts: accountsToDisplay,
    });

    // A Telegram subscription is bound to one DAO, so the card appears only when exactly one is in view: the DAO a
    // selected process belongs to, or the only account on display — which is the account the scope names, and also
    // a workspace holding a single DAO on its aggregated route.
    const notificationsAccountId =
        activeTab?.accountId ??
        (accountsToDisplay.length === 1 ? accountsToDisplay[0].id : undefined);

    const handleCreateProposal = () => {
        if (scopedAccount != null) {
            openCreateProposalFlow(scopedAccount, { hasAccountStep: false });

            return;
        }

        const params: IWorkspaceSelectAccountDialogParams = {
            accounts: accountsToDisplay,
            onAccountSelected: (account) =>
                openCreateProposalFlow(account, { hasAccountStep: true }),
            variant: 'proposal',
        };
        open(WorkspaceDialogId.SELECT_ACCOUNT, { params });
    };

    const action =
        accountsToDisplay.length > 0
            ? {
                  label: t('app.workspace.workspaceProposalsPage.main.action'),
                  onClick: handleCreateProposal,
              }
            : undefined;

    if (isUnresolvedExternal) {
        return (
            <Page.Content>
                <Page.Main
                    title={t('app.workspace.workspaceProposalsPage.main.title')}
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
                action={isScopePending ? undefined : action}
                title={t('app.workspace.workspaceProposalsPage.main.title')}
            >
                <WorkspaceProposalList
                    accounts={accountsToDisplay}
                    isAccountScoped={scopedAccount != null}
                    isPending={isScopePending}
                    pageSize={pageSize}
                />
            </Page.Main>
            <Page.Aside>
                <WorkspaceProposalsAsideCard
                    accounts={accountsToDisplay}
                    activeOption={activeOption}
                    activeTab={activeTab}
                    pageSize={pageSize}
                />
                {notificationsAccountId != null && (
                    <TelegramSubscriptionCard daoId={notificationsAccountId} />
                )}
            </Page.Aside>
        </Page.Content>
    );
};
