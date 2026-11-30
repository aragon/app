'use client';

import { useParams } from 'next/navigation';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import type { IWorkspacePageParams } from '@/shared/types';
import { WorkspaceAccountStateCard } from '../../components/workspaceAccountStateCard';
import { WorkspaceTransactionList } from '../../components/workspaceTransactionList';
import { WorkspaceTransactionsAsideCard } from '../../components/workspaceTransactionsAsideCard';
import { useWorkspaceAccountOptions } from '../../hooks/useWorkspaceAccountOptions';
import { useWorkspaceCreateTransactionAction } from '../../hooks/useWorkspaceCreateTransactionAction';

export interface IWorkspaceTransactionsPageClientProps {
    /**
     * Number of transactions to read per page.
     */
    pageSize: number;
}

/**
 * Transactions of a workspace, scoped to the account on the route.
 *
 * One page serves both scopes, as the assets page does: every scope reads the same workspace query endpoint, so a
 * single account sums into the aggregated view, and a Safe account — which has no DAO page to delegate to — is
 * readable at all.
 */
export const WorkspaceTransactionsPageClient: React.FC<
    IWorkspaceTransactionsPageClientProps
> = (props) => {
    const { pageSize } = props;

    const { t } = useTranslations();
    const { workspaceId } =
        useParams<Pick<IWorkspacePageParams, 'workspaceId'>>();

    // Every account of the workspace, or just the one the route names, held by the workspace or not.
    const {
        activeOption,
        scopedAccounts: accountsToDisplay,
        isPending: isScopePending,
    } = useWorkspaceAccountOptions();

    // An account the workspace does not hold that the lookup could not place as a DAO or a Safe: there is nothing to
    // list, so the page says what the account is instead of an empty list.
    const isUnresolvedExternal =
        activeOption?.isExternal === true &&
        activeOption.account == null &&
        !isScopePending;

    const createTransactionAction = useWorkspaceCreateTransactionAction({
        workspaceId,
        accounts: accountsToDisplay,
        selectedAccount: activeOption?.account,
    });

    if (isUnresolvedExternal) {
        return (
            <Page.Content>
                <Page.Main
                    title={t(
                        'app.workspace.workspaceTransactionsPage.main.title',
                    )}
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
                action={createTransactionAction}
                title={t('app.workspace.workspaceTransactionsPage.main.title')}
            >
                <WorkspaceTransactionList
                    accounts={accountsToDisplay}
                    isPending={isScopePending}
                    pageSize={pageSize}
                />
            </Page.Main>
            <Page.Aside>
                {!isScopePending && (
                    <WorkspaceTransactionsAsideCard
                        accounts={accountsToDisplay}
                        activeOption={activeOption}
                        pageSize={pageSize}
                    />
                )}
            </Page.Aside>
        </Page.Content>
    );
};
