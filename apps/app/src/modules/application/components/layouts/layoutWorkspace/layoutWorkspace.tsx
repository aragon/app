import {
    dehydrate,
    HydrationBoundary,
    QueryClient,
} from '@tanstack/react-query';
import { notFound } from 'next/navigation-server';
import type { ReactNode } from 'react';
import { daoOverridesOptions } from '@/shared/api/cmsService';
import { featureFlags } from '@/shared/featureFlags';
import { ErrorBoundary } from '../../errorBoundary';
import { LayoutWorkspaceContent } from './layoutWorkspaceContent';

export interface ILayoutWorkspaceProps {
    /**
     * Children of the layout.
     */
    children?: ReactNode;
}

/**
 * Layout of the workspace pages: the sections, the account pages and the pages of a workspace itself. Renders the
 * workspace navigation (sidebar from `lg`, bar below it) plus the page itself.
 *
 * The workspace is not on the path but on the query (`ws`), which a layout cannot read, so `LayoutWorkspaceContent`
 * resolves it on the client.
 *
 * The workspace itself is not fetched here. Its registry is backed by local storage for now, so it cannot be read during a
 * server render — `WorkspaceGate` loads it on the client and holds the pages back until it resolves (see
 * `docs/projectDocs/createWorkspace.md`). Once a real registry exists this layout becomes the place to fetch the
 * workspace once and hydrate it for every page.
 *
 * The CMS visibility overrides are prefetched here, for every workspace page. Every page under the workspace layout
 * that needs them reads them from the same query.
 *
 * The navigation sits beside the gate rather than inside it, so the gate holds back the page and not the way out of
 * it. `LayoutWorkspaceContent` shows it once the workspace read has answered: not while it is pending, so a link to a
 * workspace that does not exist never flashes a navigation, and not for that workspace, whose gate state carries its
 * own way out.
 *
 * The account the selector is scoped to is a query parameter (`scope`), not state, so there is nothing here to reset
 * when the workspace changes.
 *
 * The `workspaces` flag is checked here and not only on the pages: a layout renders around a page's 404, so
 * without it a disabled feature would still show the navigation and the gate.
 */
export const LayoutWorkspace: React.FC<ILayoutWorkspaceProps> = async (
    props,
) => {
    const { children } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const queryClient = new QueryClient();
    await queryClient.prefetchQuery(daoOverridesOptions());

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            <LayoutWorkspaceContent>
                <ErrorBoundary>{children}</ErrorBoundary>
            </LayoutWorkspaceContent>
        </HydrationBoundary>
    );
};
