'use client';

import { Spinner } from '@aragon/gov-ui-kit';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { type ReactNode, useEffect, useLayoutEffect } from 'react';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import { Page } from '@/shared/components/page';
import { analyticsUtils } from '@/shared/utils/analyticsUtils';
import { useWorkspaceAccounts } from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccount,
    useDefaultWorkspaceId,
    useWorkspace,
    WorkspaceRegistryScope,
} from '../../api/workspaceService';
import { WorkspaceAccountState } from '../../constants/workspaceAccountState';
import { CurrentWorkspaceIdContext } from '../../hooks/useCurrentWorkspaceId';
import { useTrackWorkspaceSafes } from '../../hooks/useTrackWorkspaceSafes';
import { useWorkspaceUrlParams } from '../../hooks/useWorkspaceUrlParams';
import {
    workspaceParam,
    workspaceUrlUtils,
} from '../../utils/workspaceUrlUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';
import { WorkspaceGateNotFound } from './workspaceGateNotFound';

const noAccounts: IWorkspaceAccount[] = [];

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
 * device. Named by `ws`, it is dropped from the URL, which falls back to the default workspace and keeps the page and
 * its other parameters; named by the path of a workspace page, there is no page to fall back to, so it gets a state of
 * its own instead of the error (`WorkspaceGateNotFound`). Any other failure keeps the generic error.
 *
 * A `scope` that names no account is dropped the same way, so every page reads it as "All accounts". Section pages
 * redirect it on the server already; on the other pages (account pages, the workspace settings page, the wizards) it is
 * dropped here. A malformed one holds the page back until it is gone. A well-formed one the accounts API does not
 * place is only known once the lookup answers, and a valid external scope must not wait on it, so the page renders
 * meanwhile. A lookup that fails keeps the scope.
 *
 * Every page below runs with at least one workspace: the default one is created first when the persistent registry
 * is empty (`useDefaultWorkspaceId`), before any state above shows. A demo workspace lives in a registry of its own, so
 * its pages never touch the persistent one, which would also drop the demo registry.
 *
 * Once the workspace has loaded, its Safes are registered for tracking (`useTrackWorkspaceSafes`), however the
 * workspace came to hold them - created, imported, added to or opened from an older registry. The call runs beside the
 * pages and never holds them back.
 */
export const WorkspaceGate: React.FC<IWorkspaceGateProps> = (props) => {
    const { children } = props;

    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { workspaceId, scope, isPathWorkspace } = useWorkspaceUrlParams();

    const isDemo =
        workspaceId != null &&
        workspaceUtils.getRegistryScope(workspaceId) ===
            WorkspaceRegistryScope.DEMO;

    // Retrying is pointless as the registry is read from local storage and fails the same way every time.
    const defaultWorkspaceIdQuery = useDefaultWorkspaceId({
        enabled: !isDemo,
        retry: false,
    });
    const workspace = useWorkspace(
        { urlParams: { id: workspaceId ?? '' } },
        { enabled: workspaceId != null, retry: false },
    );

    // Every write to the accounts invalidates the workspace, so a Safe added later is tracked as soon as it lands.
    useTrackWorkspaceSafes(workspace.data?.accounts ?? noAccounts);

    // A disabled query stays pending, so the default workspace is only waited for where it is read.
    const isDefaultPending = !isDemo && defaultWorkspaceIdQuery.isPending;
    const hasDefaultError = !isDemo && defaultWorkspaceIdQuery.error != null;
    const { error } = workspace;

    const isUnknownWs =
        !isPathWorkspace && AragonBackendServiceError.isNotFoundError(error);

    const scopeAccount = workspaceUrlUtils.parseScope(scope);
    const isMalformedScope = scope != null && scopeAccount == null;

    // A well-formed scope the workspace does not hold is looked up with the single-account query the account selector
    // reads for its external option (`useWorkspaceAccountOptions`), so the two share one request.
    const isExternalScope =
        scope != null &&
        scopeAccount != null &&
        workspace.data != null &&
        workspaceUtils.findAccountById(workspace.data.accounts, scope) == null;
    const { data: scopeAccountInfos, error: scopeAccountError } =
        useWorkspaceAccounts(
            {
                body: {
                    accounts: isExternalScope ? [scopeAccount] : [],
                },
            },
            { enabled: isExternalScope },
        );
    // A failed lookup does not prove the account missing, so only a definite not-found drops the scope.
    const isUnknownScope =
        isExternalScope &&
        workspaceUtils.resolveAccountState(
            scopeAccountInfos?.[0],
            scopeAccountError,
        ) === WorkspaceAccountState.NOT_FOUND;

    // Only what is known without a lookup holds the page back; an unknown scope is dropped under the rendered page.
    const isDroppingParams = isUnknownWs || isMalformedScope;
    const isDroppingScope = isMalformedScope || isUnknownScope;

    // The workspace and a well-formed scope are part of the analytics event context while the gate is mounted.
    const selectedAccount = scopeAccount != null ? scope : undefined;
    // Events of the events store wait for the default workspace, unless reading it failed.
    const isResolvingWorkspace = workspaceId == null && !hasDefaultError;

    // Layout effects run before any passive effect of the commit, so the events the pages below send on mount carry
    // the context. Events are released in the body, after the context is set, as the cleanup runs before it.
    useLayoutEffect(() => {
        analyticsUtils.setContext({ workspaceId, selectedAccount });

        if (isResolvingWorkspace) {
            analyticsUtils.holdStoreEvents();
        } else {
            analyticsUtils.releaseStoreEvents();
        }

        return () =>
            analyticsUtils.setContext({
                workspaceId: undefined,
                selectedAccount: undefined,
            });
    }, [workspaceId, selectedAccount, isResolvingWorkspace]);

    // A gate left while still resolving sends what it held.
    useLayoutEffect(() => () => analyticsUtils.releaseStoreEvents(), []);

    useEffect(() => {
        if (!isUnknownWs && !isDroppingScope) {
            return;
        }

        const ws = searchParams.get(workspaceParam) ?? undefined;
        const url = workspaceUrlUtils.withWorkspaceParams(
            `${pathname}?${searchParams.toString()}`,
            {
                ws: isUnknownWs ? undefined : ws,
                scope: isDroppingScope ? undefined : scope,
            },
        );

        router.replace(url);
    }, [isUnknownWs, isDroppingScope, pathname, searchParams, scope, router]);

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

    if (
        isDefaultPending ||
        workspaceId == null ||
        workspace.isPending ||
        isDroppingParams
    ) {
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
