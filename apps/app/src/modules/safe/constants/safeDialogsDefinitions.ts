import type { IDialogComponentDefinitions } from '@/shared/components/dialogProvider';
import { SafeCreateTransactionDialog } from '../dialogs/safeCreateTransactionDialog';
import { SafeDeployTransactionDialog } from '../dialogs/safeDeployTransactionDialog';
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
        addressDisplayBoundary: true,
    },
    // Same again: re-checking a proposal whose submission got no answer is read-only and must survive wallet
    // disconnection, and signing guards on the connected owner and chain itself.
    [SafeDialogId.CREATE_TRANSACTION]: {
        Component: SafeCreateTransactionDialog,
        addressDisplayBoundary: true,
    },
    [SafeDialogId.DEPLOY_TRANSACTION]: {
        Component: SafeDeployTransactionDialog,
        requiresWallet: true,
    },
};
