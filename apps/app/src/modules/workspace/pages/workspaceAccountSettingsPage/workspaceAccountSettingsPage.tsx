// Imported from the page file (not the module barrel): the RSC pulls in server-only code that must stay out of the
// barrel's client graph.

// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';
import { DaoSettingsPage } from '@/modules/settings/pages/daoSettingsPage/daoSettingsPage';
import { Page } from '@/shared/components/page';
import { featureFlags } from '@/shared/featureFlags';
import type {
    IPageSearchParams,
    IWorkspaceAccountPageParams,
} from '@/shared/types';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { WorkspaceSafeSettingsPageClient } from './workspaceSafeSettingsPageClient';

export interface IWorkspaceAccountSettingsPageProps {
    /**
     * URL parameters of the page.
     */
    params: Promise<IWorkspaceAccountPageParams>;
    /**
     * Search parameters of the page, carrying the workspace selection.
     */
    searchParams?: Promise<IPageSearchParams>;
}

/**
 * Settings of one account of a workspace, a DAO or a Safe. The aggregated scope has none: the navigation hides the
 * link there (`workspaceUtils.isSectionServed`).
 *
 * Switches on `workspaceAccountInfoUtils.resolveAccountType`.
 *
 * The DAO branch renders the DAO settings page as is: an account ID is a DAO ID, so the only adaptation is the shape
 * of the route parameters.
 *
 * See "Safe support by route" in `docs/projectDocs/createWorkspace.md`.
 */
export const WorkspaceAccountSettingsPage: React.FC<
    IWorkspaceAccountSettingsPageProps
> = async (props) => {
    const { params, searchParams } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const accountParams = await params;
    const { network, address } = accountParams;
    const accountId = workspaceAccountInfoUtils.getAccountId(accountParams);

    const accountType =
        await workspaceAccountInfoUtils.resolveAccountType(accountId);

    switch (accountType) {
        case WorkspaceAccountType.SAFE:
            return (
                <Page.Container>
                    <Page.Content>
                        <WorkspaceSafeSettingsPageClient
                            address={address}
                            network={network}
                        />
                    </Page.Content>
                </Page.Container>
            );
        case WorkspaceAccountType.DAO:
            return (
                <DaoSettingsPage
                    params={Promise.resolve({ network, addressOrEns: address })}
                    workspaceParams={workspaceUrlUtils.getUrlParams(
                        (await searchParams) ?? {},
                    )}
                />
            );
        default:
            return accountType satisfies never;
    }
};
