'use client';

import { AlertInline, Dialog, IconType, invariant } from '@aragon/gov-ui-kit';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useExportWorkspace } from '../../api/workspaceService';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import type { IWorkspaceDeleteConfirmDialogParams } from '../workspaceDeleteConfirmDialog';

export interface IWorkspaceDeleteExportDialogParams {
    /**
     * ID of the workspace to delete.
     */
    workspaceId: string;
    /**
     * Name of the workspace, passed on to the confirmation.
     */
    workspaceName: string;
}

export interface IWorkspaceDeleteExportDialogProps
    extends IDialogComponentProps<IWorkspaceDeleteExportDialogParams> {}

const namespace = 'app.workspace.workspaceDeleteExportDialog';

/**
 * First step of deleting a workspace: offers to export it, then goes on to the confirmation. Closing the dialog
 * cancels the deletion.
 */
export const WorkspaceDeleteExportDialog: React.FC<
    IWorkspaceDeleteExportDialogProps
> = (props) => {
    const { location } = props;

    invariant(
        location.params != null,
        'WorkspaceDeleteExportDialog: required parameters must be set.',
    );

    const { workspaceId, workspaceName } = location.params;

    const { t } = useTranslations();
    const { open, close } = useDialogContext();
    const {
        mutate: exportWorkspace,
        isPending: isExporting,
        isError: hasError,
        reset,
    } = useExportWorkspace();

    const handleClose = () => close(location.id);

    const handleContinue = () => {
        const params: IWorkspaceDeleteConfirmDialogParams = {
            workspaceId,
            workspaceName,
        };
        // Opening without `stack` replaces this dialog.
        open(WorkspaceDialogId.DELETE_CONFIRM, { params });
    };

    const handleExport = () => {
        reset();
        exportWorkspace(
            { urlParams: { id: workspaceId } },
            { onSuccess: handleContinue },
        );
    };

    return (
        <>
            <Dialog.Header
                description={t(`${namespace}.description`)}
                onClose={handleClose}
                title={t(`${namespace}.title`)}
            />
            {hasError && (
                <Dialog.Content className="pt-nav-related pb-group">
                    <AlertInline
                        message={t(`${namespace}.error`)}
                        variant="critical"
                    />
                </Dialog.Content>
            )}
            <Dialog.Footer
                primaryAction={{
                    label: t(`${namespace}.action.export`),
                    iconLeft: IconType.WITHDRAW,
                    onClick: handleExport,
                    isLoading: isExporting,
                }}
                secondaryAction={{
                    label: t(`${namespace}.action.skip`),
                    onClick: handleContinue,
                    disabled: isExporting,
                }}
            />
        </>
    );
};
