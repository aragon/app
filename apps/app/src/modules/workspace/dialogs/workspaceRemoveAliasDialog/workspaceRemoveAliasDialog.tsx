'use client';

import {
    AlertInline,
    DialogAlert,
    DialogAlertFooter,
    invariant,
    revealUnsafeCharacters,
} from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import {
    type IWorkspaceAlias,
    useRemoveWorkspaceAlias,
    workspaceServiceKeys,
} from '../../api/workspaceService';

export interface IWorkspaceRemoveAliasDialogParams {
    /**
     * ID of the workspace whose address book is edited.
     */
    workspaceId: string;
    /**
     * Saved name to remove.
     */
    alias: IWorkspaceAlias;
}

export interface IWorkspaceRemoveAliasDialogProps
    extends IDialogComponentProps<IWorkspaceRemoveAliasDialogParams> {}

const namespace = 'app.workspace.workspaceRemoveAliasDialog';

/**
 * Confirms the removal of a saved name from the address book of a workspace.
 */
export const WorkspaceRemoveAliasDialog: React.FC<
    IWorkspaceRemoveAliasDialogProps
> = (props) => {
    const { location } = props;

    invariant(
        location.params != null,
        'WorkspaceRemoveAliasDialog: required parameters must be set.',
    );

    const { workspaceId, alias } = location.params;

    const { t } = useTranslations();
    const { close } = useDialogContext();
    const queryClient = useQueryClient();
    const { mutateAsync: removeWorkspaceAlias, isPending } =
        useRemoveWorkspaceAlias();
    const [hasError, setHasError] = useState(false);

    const handleClose = () => close(location.id);

    const handleRemove = async () => {
        setHasError(false);

        try {
            await removeWorkspaceAlias({
                urlParams: { id: workspaceId },
                body: { address: alias.address, network: alias.network },
            });
            plausibleAnalyticsUtils.track('address_book_contact_remove', {
                network: alias.network ?? 'all',
            });
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: workspaceServiceKeys.workspace({
                        urlParams: { id: workspaceId },
                    }),
                }),
                queryClient.invalidateQueries({
                    queryKey: workspaceServiceKeys.workspaceList(),
                }),
            ]);
            handleClose();
        } catch {
            setHasError(true);
        }
    };

    return (
        <>
            <DialogAlert.Header
                title={t(`${namespace}.title`, {
                    name: revealUnsafeCharacters(alias.name),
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
                    label: t(`${namespace}.action.remove`),
                    onClick: handleRemove,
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
