'use client';

import { Button } from '@aragon/gov-ui-kit';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import {
    type IWorkspace,
    WorkspaceRegistryScope,
} from '../../api/workspaceService';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import type { IWorkspaceDeleteExportDialogParams } from '../../dialogs/workspaceDeleteExportDialog';
import { workspaceUtils } from '../../utils/workspaceUtils';

export interface IWorkspaceAdminDeleteProps {
    /**
     * Workspace to delete.
     */
    workspace: IWorkspace;
}

const namespace = 'app.workspace.workspaceAdminPage.delete';

/**
 * Deletes the workspace from this browser, through the export offer and a confirmation. A demo workspace lives in a
 * session fixture, so it cannot be deleted.
 */
export const WorkspaceAdminDelete: React.FC<IWorkspaceAdminDeleteProps> = (
    props,
) => {
    const { workspace } = props;
    const { id, name } = workspace;

    const { t } = useTranslations();
    const { open } = useDialogContext();

    if (workspaceUtils.getRegistryScope(id) === WorkspaceRegistryScope.DEMO) {
        return null;
    }

    const handleDelete = () => {
        const params: IWorkspaceDeleteExportDialogParams = {
            workspaceId: id,
            workspaceName: name,
        };
        open(WorkspaceDialogId.DELETE_EXPORT, { params });
    };

    return (
        <Page.MainSection
            description={t(`${namespace}.description`)}
            inset={false}
            title={t(`${namespace}.title`)}
        >
            <Button
                className="w-fit"
                onClick={handleDelete}
                size="md"
                variant="critical"
            >
                {t(`${namespace}.action`)}
            </Button>
        </Page.MainSection>
    );
};
