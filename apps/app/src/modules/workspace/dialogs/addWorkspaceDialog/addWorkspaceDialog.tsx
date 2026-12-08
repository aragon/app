'use client';

import { AlertInline, Dialog, RadioCard, RadioGroup } from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type ChangeEvent, useRef, useState } from 'react';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import {
    type IWorkspace,
    useCreateWorkspace,
    useImportWorkspace,
    workspaceServiceKeys,
} from '../../api/workspaceService';
import { useTrackShown } from '../../hooks/useTrackShown';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';

export interface IAddWorkspaceDialogProps extends IDialogComponentProps {}

enum AddWorkspaceOption {
    EMPTY = 'EMPTY',
    IMPORT = 'IMPORT',
}

/**
 * Name of an empty workspace. Stored data the user can rename, so not translated.
 */
const emptyWorkspaceName = 'New workspace';

export const AddWorkspaceDialog: React.FC<IAddWorkspaceDialogProps> = (
    props,
) => {
    const { location } = props;

    const { t } = useTranslations();
    const { close } = useDialogContext();
    const router = useRouter();
    const queryClient = useQueryClient();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [option, setOption] = useState(AddWorkspaceOption.EMPTY);

    useTrackShown('workspace_create_start');

    const handleClose = () => close(location.id);

    // The new workspace opens on its overview on "All accounts".
    const openWorkspace = async (
        workspace: IWorkspace,
        mode: 'new' | 'import',
    ) => {
        plausibleAnalyticsUtils.track(
            'workspace_create_success',
            { mode },
            { targetWorkspaceId: workspace.id },
        );
        await queryClient.invalidateQueries({
            queryKey: workspaceServiceKeys.workspaceList(),
        });
        handleClose();
        router.push(
            workspaceUrlUtils.getSectionUrl('overview', { ws: workspace.id }),
        );
    };

    const {
        mutate: createWorkspace,
        isPending: isCreating,
        isError: isCreateError,
        reset: resetCreate,
    } = useCreateWorkspace({
        onSuccess: (workspace) => openWorkspace(workspace, 'new'),
    });
    const {
        mutate: importWorkspace,
        isPending: isImporting,
        isError: isImportError,
        reset: resetImport,
    } = useImportWorkspace({
        onSuccess: (workspace) => openWorkspace(workspace, 'import'),
    });

    const handleOptionChange = (value: string) => {
        setOption(value as AddWorkspaceOption);
        resetCreate();
        resetImport();
    };

    const handleCreateWorkspace = () =>
        createWorkspace({
            body: {
                name: emptyWorkspaceName,
                description: '',
                avatar: null,
                links: [],
                accounts: [],
                targets: [],
            },
        });

    const handleImportWorkspace = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';

        if (file == null) {
            return;
        }

        importWorkspace(file);
    };

    const isImport = option === AddWorkspaceOption.IMPORT;

    return (
        <>
            <Dialog.Header
                onClose={handleClose}
                title={t('app.workspace.addWorkspaceDialog.title')}
            />
            <Dialog.Content className="flex flex-col gap-group pt-inset-surface-flat--fixed-16 pb-inset-surface-wide">
                <RadioGroup onValueChange={handleOptionChange} value={option}>
                    <RadioCard
                        description={t(
                            'app.workspace.addWorkspaceDialog.option.empty.description',
                        )}
                        label={t(
                            'app.workspace.addWorkspaceDialog.option.empty.label',
                        )}
                        value={AddWorkspaceOption.EMPTY}
                    />
                    <RadioCard
                        description={t(
                            'app.workspace.addWorkspaceDialog.option.import.description',
                        )}
                        label={t(
                            'app.workspace.addWorkspaceDialog.option.import.label',
                        )}
                        value={AddWorkspaceOption.IMPORT}
                    />
                </RadioGroup>
                {(isCreateError || isImportError) && (
                    <AlertInline
                        message={t(
                            isImportError
                                ? 'app.workspace.addWorkspaceDialog.importError'
                                : 'app.workspace.addWorkspaceDialog.createError',
                        )}
                        variant="critical"
                    />
                )}
                <input
                    accept="application/json,.json"
                    aria-label={t(
                        'app.workspace.addWorkspaceDialog.action.upload',
                    )}
                    className="hidden"
                    onChange={handleImportWorkspace}
                    ref={fileInputRef}
                    type="file"
                />
            </Dialog.Content>
            <Dialog.Footer
                primaryAction={
                    isImport
                        ? {
                              label: t(
                                  'app.workspace.addWorkspaceDialog.action.upload',
                              ),
                              isLoading: isImporting,
                              onClick: () => fileInputRef.current?.click(),
                          }
                        : {
                              label: t(
                                  'app.workspace.addWorkspaceDialog.action.create',
                              ),
                              isLoading: isCreating,
                              onClick: handleCreateWorkspace,
                          }
                }
                secondaryAction={{
                    label: t('app.workspace.addWorkspaceDialog.action.cancel'),
                    onClick: handleClose,
                }}
            />
        </>
    );
};
