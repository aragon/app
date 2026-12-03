'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { wizardReturnToParam } from '@/modules/application/hooks/useWizardReturnTo';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import type { IWorkspaceSelectAccountDialogParams } from '../../dialogs/workspaceSelectAccountDialog';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { useWorkspaceAccountsExecutePermission } from '../useWorkspaceAccountsExecutePermission';
import { useWorkspaceUrlParams } from '../useWorkspaceUrlParams';

export interface IUseWorkspaceCreateTransactionActionParams {
    /**
     * Accounts in view, the ones a transaction can be created on.
     */
    accounts: IWorkspaceAccount[];
    /**
     * Account the selection (`scope`) names, if any. The action then creates the transaction on it without asking.
     */
    selectedAccount?: IWorkspaceAccount;
}

export type IUseWorkspaceCreateTransactionActionResult = { label: string } & (
    | { href: string; onClick?: undefined }
    | { onClick: () => void; href?: undefined }
);

/**
 * Button props of the "new transaction" action of a workspace: a link to the create flow of the account the selection
 * names, or the account selection when several accounts are in view, the ones the connected wallet cannot
 * create a transaction on listed as disabled. A DAO account creates it through its execute flow, a Safe account
 * through the Safe transaction wizard.
 *
 * Undefined when the connected wallet (if any) cannot create a transaction on any account in view — it holds the
 * execute permission of a DAO or owns a Safe (`useWorkspaceAccountsExecutePermission`) — and while that is being
 * read: the selection dialog snapshots the permissions it is given, so an action offered while the first answers
 * arrive would freeze a disabled list that never catches up.
 */
export const useWorkspaceCreateTransactionAction = (
    params: IUseWorkspaceCreateTransactionActionParams,
): IUseWorkspaceCreateTransactionActionResult | undefined => {
    const { accounts, selectedAccount } = params;

    const { t } = useTranslations();
    const { open, close } = useDialogContext();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { ws, scope } = useWorkspaceUrlParams();

    // The wizard exits back to the page the action is on, scope and filters included.
    const query = searchParams.toString();
    const returnTo = query !== '' ? `${pathname}?${query}` : pathname;

    const { permissions, isPending } =
        useWorkspaceAccountsExecutePermission(accounts);

    const label = t('app.workspace.useWorkspaceCreateTransactionAction.label');

    const canCreateTransactionFor = (account: IWorkspaceAccount) =>
        permissions[account.id] === true;

    const getCreateTransactionUrl = (account: IWorkspaceAccount) =>
        workspaceUrlUtils.getAccountUrl(
            account,
            account.type === WorkspaceAccountType.DAO
                ? 'create/execute'
                : 'create/transaction',
            { ws, scope },
            { [wizardReturnToParam]: returnTo },
        );

    const handleAccountSelected = (account: IWorkspaceAccount) => {
        close(WorkspaceDialogId.SELECT_ACCOUNT);
        router.push(getCreateTransactionUrl(account));
    };

    const openAccountSelection = () => {
        const dialogParams: IWorkspaceSelectAccountDialogParams = {
            accounts,
            onAccountSelected: handleAccountSelected,
            variant: 'transaction',
            disabledAccountIds: accounts
                .filter((account) => !canCreateTransactionFor(account))
                .map((account) => account.id),
        };
        open(WorkspaceDialogId.SELECT_ACCOUNT, { params: dialogParams });
    };

    if (isPending) {
        return undefined;
    }

    if (selectedAccount != null) {
        return canCreateTransactionFor(selectedAccount)
            ? { label, href: getCreateTransactionUrl(selectedAccount) }
            : undefined;
    }

    return accounts.some(canCreateTransactionFor)
        ? { label, onClick: openAccountSelection }
        : undefined;
};
