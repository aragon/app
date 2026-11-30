// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
import { Page } from '@/shared/components/page';
import { featureFlags } from '@/shared/featureFlags';
import type { IPageSearchParams } from '@/shared/types';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { WorkspaceAssetsPageClient } from './workspaceAssetsPageClient';

export interface IWorkspaceAssetsPageProps {
    /**
     * Search parameters of the page, carrying the workspace selection.
     */
    searchParams: Promise<IPageSearchParams>;
}

/**
 * Number of assets read per page. Matches the DAO assets page; the workspace API caps the page size at 50.
 */
export const workspaceAssetsCount = 20;

/**
 * `/assets`: the assets of the scope, every account of the workspace or one account.
 *
 * Every scope reads `POST /v2/workspaces/query/assets`, which is what keeps a single account summing into the
 * aggregated view — both come out of the same aggregation — and what makes a Safe account, which has no DAO page to
 * delegate to, readable at all. Every account type has this section (see "Safe support by route" in
 * `docs/projectDocs/createWorkspace.md`).
 *
 * The client is keyed by the scope, so its state starts over when the scope changes.
 *
 * Nothing is prefetched: the asset queries need the account list, which only exists in the local-storage registry
 * and is therefore resolved on the client (see `docs/projectDocs/createWorkspace.md`).
 */
export const WorkspaceAssetsPage: React.FC<IWorkspaceAssetsPageProps> = async (
    props,
) => {
    const { searchParams } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    // Validates the scope, redirecting a URL that cannot be served; the client resolves the accounts it reads.
    const scopeAccount = await workspaceAccountInfoUtils.resolveSectionScope(
        'assets',
        await searchParams,
    );

    return (
        <Page.Container>
            <WorkspaceAssetsPageClient
                key={scopeAccount?.accountId}
                pageSize={workspaceAssetsCount}
            />
        </Page.Container>
    );
};
