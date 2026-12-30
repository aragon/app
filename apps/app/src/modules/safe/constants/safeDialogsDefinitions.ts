import type { IDialogComponentDefinitions } from '@/shared/components/dialogProvider';
import { SafeApproveTransactionDialog } from '../dialogs/safeApproveTransactionDialog';
import { SafeCreateTransactionDialog } from '../dialogs/safeCreateTransactionDialog';
import { SafeDeployTransactionDialog } from '../dialogs/safeDeployTransactionDialog';
import { SafePermissionCheckDialog } from '../dialogs/safePermissionCheckDialog';
import { SafeProposalTransactionDialog } from '../dialogs/safeProposalTransactionDialog';
import { SafeTransactionDialog } from '../dialogs/safeTransactionDialog';
import { SafeDialogId } from './safeDialogId';

export const safeDialogsDefinitions: Record<
    SafeDialogId,
    IDialogComponentDefinitions
> = {
    // Known-hash reconciliation is read-only and must survive wallet disconnection.
    // The controller guards each wallet action against its reviewed account and chain.
    [SafeDialogId.PROPOSAL_TRANSACTION]: {
        Component: SafeProposalTransactionDialog,
    },
    // Same as the proposal flow: re-checking an execution already sent is read-only and must survive wallet
    // disconnection, and every wallet action guards on the connected owner and chain itself.
    [SafeDialogId.TRANSACTION]: {
        Component: SafeTransactionDialog,
    },
    [SafeDialogId.CREATE_TRANSACTION]: {
        Component: SafeCreateTransactionDialog,
        requiresWallet: true,
    },
    [SafeDialogId.APPROVE_TRANSACTION]: {
        Component: SafeApproveTransactionDialog,
        requiresWallet: true,
    },
    [SafeDialogId.PERMISSION_CHECK]: {
        Component: SafePermissionCheckDialog,
        hiddenDescription:
            'app.governance.permissionCheckDialog.a11y.description',
    },
    [SafeDialogId.DEPLOY_TRANSACTION]: {
        Component: SafeDeployTransactionDialog,
        requiresWallet: true,
    },
};
