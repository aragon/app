'use client';

import { Spinner } from '@aragon/gov-ui-kit';
import type { ReactNode } from 'react';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import { Page } from '@/shared/components/page';
import {
    useDefaultWorkspace,
    useWorkspace,
    WorkspaceRegistryScope,
} from '../../api/workspaceService';
import { CurrentWorkspaceIdContext } from '../../hooks/useCurrentWorkspaceId';
import { useWorkspaceUrlParams } from '../../hooks/useWorkspaceUrlParams';
import { workspaceUtils } from '../../utils/workspaceUtils';
import { WorkspaceGateNotFound } from './workspaceGateNotFound';

export interface IWorkspaceGateProps {
    /**
     * Children rendered once the workspace has loaded.
     */
    children?: ReactNode;
}

/**
 * Resolves the workspace of the pages below and renders them only once it has loaded, providing its ID
 * (`useCurrentWorkspaceId`).
 *
 * The workspace is the one on the path of a workspace page, else the one `ws` names, else the default workspace
 * (`useWorkspaceUrlParams`). The workspace registry is backed by local storage, so it cannot be read during a server
 * render (see `docs/projectDocs/createWorkspace.md`) and the loading and error states have to live on the client.
 * Owning them here is what lets every page below assume a loaded workspace, and every page reads the workspace under
 * the same query key, so this costs no extra request.
 *
 * A workspace the registry does not hold is the expected outcome of a shared link, as the registry lives on one
 * device, so it gets a state of its own instead of the error (`WorkspaceGateNotFound`). Any other failure keeps the
 * generic error.
 *
 * Every page below runs with at least one workspace: the default one is created first when the persistent registry
 * is empty (`useDefaultWorkspace`), before any state above shows. A demo workspace lives in a registry of its own, so
 * its pages never touch the persistent one, which would also drop the demo registry.
 */
export const WorkspaceGate: React.FC<IWorkspaceGateProps> = (props) => {
    const { children } = props;

    const { workspaceId } = useWorkspaceUrlParams();

    const isDemo =
        workspaceId != null &&
        workspaceUtils.getRegistryScope(workspaceId) ===
            WorkspaceRegistryScope.DEMO;

    // Retrying is pointless as the registry is read from local storage and fails the same way every time.
    // Getting started is left alone: a visitor who arrives by a shared link is not sent to it, nor away from their
    // workspace while it is owed (see `useDefaultWorkspace`).
    const defaultWorkspace = useDefaultWorkspace(
        {},
        { enabled: !isDemo, retry: false },
    );
    const workspace = useWorkspace(
        { urlParams: { id: workspaceId ?? '' } },
        { enabled: workspaceId != null, retry: false },
    );

    // A disabled query stays pending, so the default workspace is only waited for where it is read.
    const isDefaultPending = !isDemo && defaultWorkspace.isPending;
    const hasDefaultError = !isDemo && defaultWorkspace.error != null;
    const { error } = workspace;

    if (
        hasDefaultError ||
        (error != null && !AragonBackendServiceError.isNotFoundError(error))
    ) {
        return (
            <Page.Error
                descriptionKey="app.workspace.workspaceGate.error.description"
                titleKey="app.workspace.workspaceGate.error.title"
            />
        );
    }

    if (isDefaultPending || workspaceId == null || workspace.isPending) {
        return (
            // biome-ignore lint/plugin/noPrimitiveSpacing: loading placeholder, 80 px above and below the spinner
            <div className="flex grow items-center justify-center py-20">
                <Spinner size="lg" variant="neutral" />
            </div>
        );
    }

    if (error != null) {
        return <WorkspaceGateNotFound />;
    }

    return (
        <CurrentWorkspaceIdContext.Provider value={workspaceId}>
            {children}
        </CurrentWorkspaceIdContext.Provider>
    );
};
