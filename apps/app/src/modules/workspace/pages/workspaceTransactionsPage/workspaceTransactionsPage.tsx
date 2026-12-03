// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
import { Page } from '@/shared/components/page';
import { featureFlags } from '@/shared/featureFlags';
import type { IPageSearchParams } from '@/shared/types';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { WorkspaceTransactionsPageClient } from './workspaceTransactionsPageClient';

export interface IWorkspaceTransactionsPageProps {
    /**
     * Search parameters of the page, carrying the workspace selection.
     */
    searchParams: Promise<IPageSearchParams>;
}

/**
 * Number of transactions read per page.
 */
export const workspaceTransactionsCount = 20;

/**
 * `/transactions`: the transactions of the scope, every account of the workspace or one account.
 *
 * Every scope reads `POST /v2/workspaces/query/transactions`, which is what keeps a single account summing into the
 * aggregated view — both come out of the same aggregation — and what makes a Safe account, which has no DAO page to
 * delegate to, readable at all. Every account type has this section (see "Safe support by route" in
 * `docs/projectDocs/createWorkspace.md`).
 *
 * The client is keyed by the scope, so its tabs and filters start over when the scope changes.
 *
 * Like the other workspace pages it performs no prefetch: the accounts to query come from the workspace registry,
 * which is backed by local storage and cannot be read during a server render, so a prefetch would always miss (see
 * `docs/projectDocs/createWorkspace.md`). Once a real registry lands, `layoutWorkspace` fetches the workspace for
 * every page and this page prefetches `workspaceTransactionsOptions` the way `daoTransactionsPage` does.
 */
export const WorkspaceTransactionsPage: React.FC<
    IWorkspaceTransactionsPageProps
> = async (props) => {
    const { searchParams } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    // Validates the scope, redirecting a URL that cannot be served; the client resolves the accounts it reads.
    const scopeAccount = await workspaceAccountInfoUtils.resolveSectionScope(
        'transactions',
        await searchParams,
    );

    return (
        <Page.Container>
            <WorkspaceTransactionsPageClient
                key={scopeAccount?.accountId}
                pageSize={workspaceTransactionsCount}
            />
        </Page.Container>
    );
};
