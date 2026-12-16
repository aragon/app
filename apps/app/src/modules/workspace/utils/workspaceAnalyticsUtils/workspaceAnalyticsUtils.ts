import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import type { IWorkspaceAccount } from '../../api/workspaceService';
import {
    type IWorkspaceTodoItem,
    WorkspaceTodoType,
} from '../../hooks/useWorkspaceTodoData';

/**
 * How an account joins a workspace: picked among the existing ones, created from the app, or added from the banner of
 * an account the workspace does not hold.
 */
export type WorkspaceAccountAddMethod = 'existing' | 'create' | 'external';

/**
 * Where a to-do was opened from: the to-do list or the preview of the overview.
 */
export type WorkspaceTodoSource = 'list' | 'preview';

class WorkspaceAnalyticsUtils {
    /**
     * Tracks the start of adding the given number of accounts, if any.
     */
    trackAccountAddStart = (
        method: WorkspaceAccountAddMethod,
        count: number,
    ) => {
        if (count === 0) {
            return;
        }

        plausibleAnalyticsUtils.track('account_add_start', { method, count });
    };

    /**
     * Tracks the start of adding the selected accounts: those created in the dialog started their adding there.
     */
    trackSelectionAddStart = (
        accounts: IWorkspaceAccount[],
        createdIds: ReadonlySet<string>,
    ) =>
        this.trackAccountAddStart(
            'existing',
            accounts.filter((account) => !createdIds.has(account.id)).length,
        );

    /**
     * Tracks one account added to a workspace, with the account and the workspace as private props.
     */
    trackAccountAdded = (
        account: IWorkspaceAccount,
        method: WorkspaceAccountAddMethod,
        workspaceId: string,
    ) =>
        plausibleAnalyticsUtils.track(
            'account_add_success',
            {
                method,
                accountType: account.type.toLowerCase(),
                network: account.network,
            },
            plausibleAnalyticsUtils.getPrivateProps({
                network: account.network,
                address: account.address,
                workspaceId,
            }),
        );

    /**
     * Tracks the selected accounts added to a workspace, one event each.
     */
    trackSelectionAdded = (
        accounts: IWorkspaceAccount[],
        createdIds: ReadonlySet<string>,
        workspaceId: string,
    ) => {
        for (const account of accounts) {
            this.trackAccountAdded(
                account,
                createdIds.has(account.id) ? 'create' : 'existing',
                workspaceId,
            );
        }
    };

    /**
     * Tracks a to-do opened, with its account and, for a Safe transaction, its hash as private props.
     */
    trackTodoClick = (todo: IWorkspaceTodoItem, source: WorkspaceTodoSource) =>
        plausibleAnalyticsUtils.track(
            'todo_click',
            { todoType: todo.type.toLowerCase(), source },
            todo.type === WorkspaceTodoType.PROPOSAL
                ? plausibleAnalyticsUtils.getPrivateProps({
                      network: todo.dao.network,
                      address: todo.dao.address,
                  })
                : plausibleAnalyticsUtils.getPrivateProps({
                      network: todo.account.network,
                      address: todo.account.address,
                      safeTxHash: todo.transaction.safeTxHash,
                  }),
        );
}

export const workspaceAnalyticsUtils = new WorkspaceAnalyticsUtils();
