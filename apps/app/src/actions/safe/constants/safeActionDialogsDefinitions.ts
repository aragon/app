import type { IDialogComponentDefinitions } from '@/shared/components/dialogProvider';
import { SafeSelectOwnerDialog } from '../dialogs/safeSelectOwnerDialog';
import { SafeActionDialogId } from './safeActionDialogId';

export const safeActionDialogsDefinitions: Record<
    SafeActionDialogId,
    IDialogComponentDefinitions
> = {
    [SafeActionDialogId.SELECT_OWNER]: { Component: SafeSelectOwnerDialog },
};
