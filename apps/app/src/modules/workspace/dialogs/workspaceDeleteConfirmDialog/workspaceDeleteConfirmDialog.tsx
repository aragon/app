'use client';

import {
    AlertInline,
    DialogAlert,
    DialogAlertFooter,
    invariant,
    revealUnsafeCharacters,
} from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import {
    useDeleteWorkspace,
    WorkspaceRegistryScope,
    workspaceService,
    workspaceServiceKeys,
} from '../../api/workspaceService';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';

export interface IWorkspaceDeleteConfirmDialogParams {
    /**
     * ID of the workspace to delete.
     */
    workspaceId: string;
    /**
     * Name of the workspace, shown in the title.
     */
    workspaceName: string;
}

export interface IWorkspaceDeleteConfirmDialogProps
    extends IDialogComponentProps<IWorkspaceDeleteConfirmDialogParams> {}

const namespace = 'app.workspace.workspaceDeleteConfirmDialog';

/**
 * Confirms the deletion of a workspace from this browser, then opens the first workspace left, or the workspace entry
 * route, which creates the default workspace and shows Getting started, when none is.
 */
export const WorkspaceDeleteConfirmDialog: React.FC<
    IWorkspaceDeleteConfirmDialogProps
> = (props) => {
    const { location } = props;

    invariant(
        location.params != null,
        'WorkspaceDeleteConfirmDialog: required parameters must be set.',
    );

    const { workspaceId, workspaceName } = location.params;

    const { t } = useTranslations();
    const { close } = useDialogContext();
    const router = useRouter();
    const queryClient = useQueryClient();
    const {
        mutate: deleteWorkspace,
        isPending,
        isError: hasError,
        reset,
    } = useDeleteWorkspace();

    const handleClose = () => close(location.id);

    // The workspace is gone by now, so a failure here must not read as a failed deletion: the user is sent on either way.
    const handleDeleted = async () => {
        plausibleAnalyticsUtils.track('workspace_delete');

        let nextWorkspaceId: string | undefined;

        try {
            // Read before the queries are refreshed: with none left, refreshing the default workspace creates one.
            const [nextWorkspace] = await workspaceService.getWorkspaceList(
                WorkspaceRegistryScope.PERSISTENT,
            );
            nextWorkspaceId = nextWorkspace?.id;

            // The workspace query of the deleted one is not invalidated: the page reading it is still mounted until the
            // navigation below, and refetching it would show the not-found state first. It is removed after navigating.
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: workspaceServiceKeys.workspaceList(),
                }),
                queryClient.invalidateQueries({
                    queryKey: workspaceServiceKeys.defaultWorkspaceId(),
                }),
            ]);
        } finally {
            handleClose();
            router.replace(
                nextWorkspaceId == null
                    ? '/workspace'
                    : workspaceUrlUtils.getSectionUrl('overview', {
                          ws: nextWorkspaceId,
                      }),
            );
            // Removed, not invalidated: removing does not refetch for the page still mounted, and a cached copy would
            // otherwise reopen the deleted workspace from history (back to `?ws=`) until it goes stale.
            queryClient.removeQueries({
                queryKey: workspaceServiceKeys.workspace({
                    urlParams: { id: workspaceId },
                }),
                exact: true,
            });
        }
    };

    const handleDelete = () => {
        reset();
        deleteWorkspace(
            { urlParams: { id: workspaceId } },
            { onSuccess: handleDeleted },
        );
    };

    return (
        <>
            <DialogAlert.Header
                title={t(`${namespace}.title`, {
                    name: revealUnsafeCharacters(workspaceName),
                })}
            />
            <DialogAlert.Content>
                <div className="flex flex-col gap-group pb-group">
                    <p className="type-supporting--body-size text-surface-secondary">
                        {t(`${namespace}.description`)}
                    </p>
                    {hasError && (
                        <AlertInline
                            message={t(`${namespace}.error`)}
                            variant="critical"
                        />
                    )}
                </div>
            </DialogAlert.Content>
            <DialogAlertFooter
                actionButton={{
                    label: t(`${namespace}.action.delete`),
                    onClick: handleDelete,
                    isLoading: isPending,
                }}
                cancelButton={{
                    label: t(`${namespace}.action.cancel`),
                    onClick: handleClose,
                }}
            />
        </>
    );
};
