// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
import { Page } from '@/shared/components/page';
import { featureFlags } from '@/shared/featureFlags';
import type { IPageSearchParams } from '@/shared/types';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { WorkspaceTodosPageClient } from './workspaceTodosPageClient';

export interface IWorkspaceTodosPageProps {
    /**
     * Search parameters of the page, carrying the workspace selection.
     */
    searchParams: Promise<IPageSearchParams>;
}

/**
 * `/todos`: the to-dos of the connected wallet across the scope, every account of the workspace or one account.
 *
 * The client is keyed by the scope, so its state starts over when the scope changes.
 *
 * Nothing is prefetched: to-dos belong to the wallet, which only the client knows, and the account list lives in
 * the local-storage registry (see `docs/projectDocs/createWorkspace.md`).
 */
export const WorkspaceTodosPage: React.FC<IWorkspaceTodosPageProps> = async (
    props,
) => {
    const { searchParams } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    // Validates the scope, redirecting a URL that cannot be served; the client resolves the accounts it reads.
    const scopeAccount = await workspaceAccountInfoUtils.resolveSectionScope(
        'todos',
        await searchParams,
    );

    return (
        <Page.Container>
            <WorkspaceTodosPageClient key={scopeAccount?.accountId} />
        </Page.Container>
    );
};
