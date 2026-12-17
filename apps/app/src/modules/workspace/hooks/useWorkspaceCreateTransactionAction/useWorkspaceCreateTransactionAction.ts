'use client';

import { useRouter } from 'next/navigation';
import { useWizardReturnToQuery } from '@/modules/application/hooks/useWizardReturnTo';
import {
    type ProposalActionsPreset,
    proposalActionsPresetParam,
} from '@/modules/governance/constants/proposalActionsPreset';
import {
    type ProposalWizardStart,
    proposalWizardStartParam,
} from '@/modules/governance/constants/proposalWizardStart';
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
import { useWorkspaceCreateProposalFlow } from '../useWorkspaceCreateProposalFlow';
import { useWorkspaceUrlParams } from '../useWorkspaceUrlParams';

export interface IUseWorkspaceCreateTransactionActionParams {
    /**
     * Accounts in view, the ones a transaction can be created on.
     */
    accounts: IWorkspaceAccount[];
    /**
     * Account the selection (`scope`) names, if any. The action then creates the transaction on it without asking for
     * an account, as it does when a single account is in view.
     */
    selectedAccount?: IWorkspaceAccount;
    /**
     * Preset of actions the create flow opens with, e.g. a transfer.
     */
    actionsPreset?: ProposalActionsPreset;
}

export type IUseWorkspaceCreateTransactionActionResult = { label: string } & (
    | { href: string; onClick?: undefined }
    | { onClick: () => void; href?: undefined }
);

const proposalWizardStart: ProposalWizardStart = 'actions';

/**
 * Button props of the "new transaction" action of a workspace, for the account the selection names or the single
 * account in view, else through the account selection.
 *
 * A Safe account the connected wallet owns creates the transaction through the Safe transaction wizard, a DAO account
 * on which it holds the execute permission (`useWorkspaceAccountsExecutePermission`) through its execute flow. Any
 * other DAO account creates it as a proposal: the process selection, its permission check, then the proposal wizard
 * of the process, started on the actions. A Safe the wallet does not own is listed as disabled in the selection.
 *
 * Undefined when no account in view is a DAO or a Safe the wallet owns, and while the permissions are being read:
 * the selection dialog snapshots the permissions and destinations it is given, so an action offered while the first
 * answers arrive would freeze a list that never catches up.
 */
export const useWorkspaceCreateTransactionAction = (
    params: IUseWorkspaceCreateTransactionActionParams,
): IUseWorkspaceCreateTransactionActionResult | undefined => {
    const { accounts, selectedAccount, actionsPreset } = params;

    const { t } = useTranslations();
    const { open, close } = useDialogContext();
    const router = useRouter();
    const { ws, scope } = useWorkspaceUrlParams();
    const openCreateProposalFlow = useWorkspaceCreateProposalFlow();

    // The wizard exits back to the page the action is on, scope and filters included.
    const returnToQuery = useWizardReturnToQuery();

    const { permissions, isPending } =
        useWorkspaceAccountsExecutePermission(accounts);

    const label = t('app.workspace.useWorkspaceCreateTransactionAction.label');

    const canExecuteOn = (account: IWorkspaceAccount) =>
        permissions[account.id] === true;

    // Any DAO takes a proposal, a Safe only takes a transaction from one of its owners.
    const isAccountEligible = (account: IWorkspaceAccount) =>
        account.type === WorkspaceAccountType.DAO || canExecuteOn(account);

    const getCreateTransactionUrl = (account: IWorkspaceAccount) =>
        workspaceUrlUtils.getAccountUrl(
            account,
            account.type === WorkspaceAccountType.DAO
                ? 'create/execute'
                : 'create/transaction',
            { ws, scope },
            { ...returnToQuery, [proposalActionsPresetParam]: actionsPreset },
        );

    const openProposalFlow = (
        account: IWorkspaceAccount,
        hasAccountStep: boolean,
    ) =>
        openCreateProposalFlow(account, {
            hasAccountStep,
            query: {
                [proposalWizardStartParam]: proposalWizardStart,
                [proposalActionsPresetParam]: actionsPreset,
            },
        });

    const handleAccountSelected = (account: IWorkspaceAccount) => {
        if (!canExecuteOn(account)) {
            openProposalFlow(account, true);

            return;
        }

        close(WorkspaceDialogId.SELECT_ACCOUNT);
        router.push(getCreateTransactionUrl(account));
    };

    const openAccountSelection = () => {
        const dialogParams: IWorkspaceSelectAccountDialogParams = {
            accounts,
            onAccountSelected: handleAccountSelected,
            variant: 'transaction',
            disabledAccountIds: accounts
                .filter((account) => !isAccountEligible(account))
                .map((account) => account.id),
        };
        open(WorkspaceDialogId.SELECT_ACCOUNT, { params: dialogParams });
    };

    if (isPending) {
        return undefined;
    }

    const singleAccount =
        selectedAccount ?? (accounts.length === 1 ? accounts[0] : undefined);

    if (singleAccount != null) {
        if (canExecuteOn(singleAccount)) {
            return { label, href: getCreateTransactionUrl(singleAccount) };
        }

        return isAccountEligible(singleAccount)
            ? { label, onClick: () => openProposalFlow(singleAccount, false) }
            : undefined;
    }

    return accounts.some(isAccountEligible)
        ? { label, onClick: openAccountSelection }
        : undefined;
};
