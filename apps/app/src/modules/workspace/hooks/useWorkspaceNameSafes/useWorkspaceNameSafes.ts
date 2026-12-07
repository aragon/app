'use client';

import { useDialogContext } from '@/shared/components/dialogProvider';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import type { IWorkspaceAliasDialogParams } from '../../dialogs/workspaceAliasDialog';

/**
 * Opens the name dialog for each Safe just added to a workspace, one after another, bound to the Safe's network: a
 * Safe has no name of its own. Closing a dialog without saving leaves that Safe unnamed. DAOs have a name and are
 * skipped.
 * @returns A function taking the workspace, the accounts added to it, and what to do once all are named.
 */
export const useWorkspaceNameSafes = () => {
    const { open, close } = useDialogContext();

    return (
        workspaceId: string,
        accounts: IWorkspaceAccount[],
        onDone?: () => void,
    ) => {
        const safes = accounts.filter(
            ({ type }) => type === WorkspaceAccountType.SAFE,
        );

        const nameAt = (index: number) => {
            const safe = safes[index];

            if (safe == null) {
                onDone?.();
                return;
            }

            const next = () => {
                close(WorkspaceDialogId.ALIAS);
                nameAt(index + 1);
            };
            const params: IWorkspaceAliasDialogParams = {
                workspaceId,
                address: safe.address,
                network: safe.network,
                position: { index: index + 1, count: safes.length },
                onClose: next,
            };
            open(WorkspaceDialogId.ALIAS, { params, onClose: next });
        };

        nameAt(0);
    };
};
