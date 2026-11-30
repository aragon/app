'use client';

import { Spinner } from '@aragon/gov-ui-kit';
import { useParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import { Page } from '@/shared/components/page';
import type { IWorkspaceAccountPageParams } from '@/shared/types';
import {
    useDefaultWorkspace,
    useWorkspace,
    WorkspaceRegistryScope,
} from '../../api/workspaceService';
import {
    workspaceAllAccountsSegment,
    workspaceUtils,
} from '../../utils/workspaceUtils';
import { WorkspaceGateAccountPrompt } from './workspaceGateAccountPrompt';
import { WorkspaceGateNotFound } from './workspaceGateNotFound';

export interface IWorkspaceGateProps {
    /**
     * ID of the workspace.
     */
    workspaceId: string;
    /**
     * Children rendered once the workspace has loaded.
     */
    children?: ReactNode;
}

/**
 * Loads the workspace of the pages below and renders them only once it has resolved.
 *
 * The workspace registry is backed by local storage, so it cannot be read during a server render (see
 * `docs/projectDocs/createWorkspace.md`) and the loading and error states have to live on the client. Owning them
 * here is what lets every page below assume a loaded workspace, and every page reads the workspace under the same
 * query key, so this costs no extra request.
 *
 * A workspace the registry does not hold is the expected outcome of a shared link, as the registry lives on one
 * device, so it gets states of its own instead of the error: a link scoped to an account offers to open the same page
 * in one of the reader's workspaces (`WorkspaceGateAccountPrompt`), any other link offers a way into them
 * (`WorkspaceGateNotFound`). Any other failure keeps the generic error.
 *
 * Every page below runs with at least one workspace: the default one is created first when the persistent registry
 * is empty (`useDefaultWorkspace`), before any state above shows. A demo workspace lives in a registry of its own, so
 * its pages never touch the persistent one, which would also drop the demo registry.
 */
export const WorkspaceGate: React.FC<IWorkspaceGateProps> = (props) => {
    const { workspaceId, children } = props;

    // Absent on the routes that are not account-scoped, e.g. `all/` and `admin`.
    const { accountId } = useParams<Partial<IWorkspaceAccountPageParams>>();

    const isDemo =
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
        { urlParams: { id: workspaceId } },
        { retry: false },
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

    if (isDefaultPending || workspace.isPending) {
        return (
            // biome-ignore lint/plugin/noPrimitiveSpacing: loading placeholder, 80 px above and below the spinner
            <div className="flex grow items-center justify-center py-20">
                <Spinner size="lg" variant="neutral" />
            </div>
        );
    }

    if (error != null) {
        // An account segment that is not a valid account ID reads as the aggregated one, so it gets the plain state.
        const accountScope = workspaceUtils.resolveAccountScope(accountId);

        return accountScope === workspaceAllAccountsSegment ? (
            <WorkspaceGateNotFound />
        ) : (
            <WorkspaceGateAccountPrompt accountId={accountScope} />
        );
    }

    return children;
};
