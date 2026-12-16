'use client';

import { Spinner } from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import {
    type ReactNode,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import {
    useWorkspace,
    workspaceService,
    workspaceServiceKeys,
} from '@/modules/workspace/api/workspaceService';
import { WorkspaceExternalAccountBanner } from '@/modules/workspace/components/workspaceExternalAccountBanner';
import { WorkspaceGate } from '@/modules/workspace/components/workspaceGate';
import { WorkspaceDialogId } from '@/modules/workspace/constants/workspaceDialogId';
import workspaceDemoFixture from '@/modules/workspace/fixtures/workspaceDemo.fixture.json';
import { useWorkspaceUrlParams } from '@/modules/workspace/hooks/useWorkspaceUrlParams';
import { workspaceWelcomeUtils } from '@/modules/workspace/utils/workspaceWelcomeUtils';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { analyticsUtils } from '@/shared/utils/analyticsUtils';
import { ErrorBoundary } from '../../errorBoundary';
import { NavigationWorkspace } from '../../navigations/navigationWorkspace';
import { LayoutSidebar } from '../layoutSidebar';

export interface ILayoutWorkspaceContentProps {
    /**
     * Pages of the workspace, held back by `WorkspaceGate` until the workspace has loaded.
     */
    children?: ReactNode;
}

/**
 * Workspace navigation beside the gated pages, once the workspace read has answered and the workspace exists.
 *
 * The workspace is resolved like the gate does (`useWorkspaceUrlParams`): until the default workspace is read, there
 * is no workspace to navigate, so the gate shows alone, with its spinner and, when the read fails, its error.
 *
 * Above the pages, `WorkspaceExternalAccountBanner` offers to add the account being looked at when the workspace does
 * not hold it, the way `BannerDao` sits above the DAO pages. The pages' error boundary resets on a workspace or scope
 * change too, which keeps the pathname.
 *
 * While the read is pending the gate shows its spinner alone: the navigation would otherwise paint and then vanish
 * for a workspace that does not exist. A workspace that does not exist has nothing to navigate — its selectors would be
 * empty and its links lead to sections of nothing — so the gate's state is left alone, with its own way out, as a DAO
 * page is when its DAO does not exist. A read that failed for another reason keeps the navigation as a way out.
 *
 * Only the navigation comes and goes: the gate keeps its place in the tree. Remounting it would refetch a failed
 * read, which puts the query back to pending and loops.
 */
export const LayoutWorkspaceContent: React.FC<ILayoutWorkspaceContentProps> = (
    props,
) => {
    const { children } = props;
    const queryClient = useQueryClient();
    const { open } = useDialogContext();
    const { workspaceId, ws, scope } = useWorkspaceUrlParams();
    const isDemoWorkspace =
        workspaceId != null && Object.hasOwn(workspaceDemoFixture, workspaceId);
    // Only a demo workspace waits, for its session registry to be installed; the persistent registry is always there.
    const [readyDemoWorkspaceId, setReadyDemoWorkspaceId] = useState<string>();
    const isRegistryReady =
        workspaceId != null &&
        (!isDemoWorkspace || readyDemoWorkspaceId === workspaceId);
    const isInstallingDemo = isDemoWorkspace && !isRegistryReady;

    // The gate puts the workspace in the context of analytics events and mounts only once the demo registry is
    // installed, so the events of the events store wait until then (the page view of the demo's first page) and the
    // gate releases them. Layout effects run before any passive effect of the commit, so the page view is held too.
    useLayoutEffect(() => {
        if (isInstallingDemo) {
            analyticsUtils.holdStoreEvents();
        }
    }, [isInstallingDemo]);

    // A layout left while the demo is still installing sends what it held.
    useLayoutEffect(() => () => analyticsUtils.releaseStoreEvents(), []);

    useEffect(() => {
        if (workspaceId == null || isRegistryReady) {
            return;
        }

        // Read in an effect, as session storage is not there on the server.
        if (workspaceService.hasSessionWorkspace(workspaceId)) {
            setReadyDemoWorkspaceId(workspaceId);
            return;
        }

        let isActive = true;
        const bootstrapRegistry = async () => {
            try {
                await workspaceService.activateSessionWorkspaceRegistry(
                    JSON.stringify(workspaceDemoFixture),
                );
                // A reset makes the lists already read above this layout (the address book) read the fixture.
                void queryClient.resetQueries({
                    queryKey: workspaceServiceKeys.workspaceList(),
                });
                void queryClient.resetQueries({
                    queryKey: workspaceServiceKeys.workspace({
                        urlParams: { id: workspaceId },
                    }),
                });
            } finally {
                if (isActive) {
                    setReadyDemoWorkspaceId(workspaceId);
                }
            }
        };

        void bootstrapRegistry();

        return () => {
            isActive = false;
        };
    }, [isRegistryReady, queryClient, workspaceId]);

    // Same query and options as the gate, so this observes its read rather than adding one.
    const { status, error } = useWorkspace(
        { urlParams: { id: workspaceId ?? '' } },
        { enabled: isRegistryReady, retry: false },
    );

    // The user who just created this workspace enters it here: greet them once. Returning to the workspace or
    // creating another one shows nothing, and the demo is never greeted.
    const hasOpenedWelcomeRef = useRef(false);

    useEffect(() => {
        if (
            !isRegistryReady ||
            isDemoWorkspace ||
            hasOpenedWelcomeRef.current
        ) {
            return;
        }

        if (!workspaceWelcomeUtils.isWelcomePending()) {
            return;
        }

        hasOpenedWelcomeRef.current = true;
        // Seen once shown, as every way out of the dialog dismisses it.
        workspaceWelcomeUtils.markWelcomeSeen();
        open(WorkspaceDialogId.WELCOME);
    }, [isRegistryReady, isDemoWorkspace, open]);
    const hasNavigation =
        status === 'success' ||
        (status === 'error' &&
            !AragonBackendServiceError.isNotFoundError(error));

    // Only the demo waits here, for its session registry; the gate below must not read it before it is installed. An
    // unresolved default workspace goes to the gate, which owns its pending and error states.
    if (isInstallingDemo) {
        return (
            <LayoutSidebar navigation={null}>
                {/* biome-ignore lint/plugin/noPrimitiveSpacing: loading placeholder, 80 px above and below the spinner */}
                <div className="flex grow items-center justify-center py-20">
                    <Spinner size="lg" variant="neutral" />
                </div>
            </LayoutSidebar>
        );
    }

    return (
        <LayoutSidebar
            navigation={
                hasNavigation && workspaceId != null ? (
                    <NavigationWorkspace workspaceId={workspaceId} />
                ) : null
            }
        >
            <WorkspaceGate>
                <WorkspaceExternalAccountBanner />
                <ErrorBoundary resetKey={`${ws ?? ''}|${scope ?? ''}`}>
                    {children}
                </ErrorBoundary>
            </WorkspaceGate>
        </LayoutSidebar>
    );
};
