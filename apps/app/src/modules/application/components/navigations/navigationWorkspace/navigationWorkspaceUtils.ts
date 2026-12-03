import { IconType } from '@aragon/gov-ui-kit';
import type { WorkspaceAccountType } from '@/modules/workspace/api/workspaceService';
import {
    type IWorkspaceUrlParams,
    workspaceUrlUtils,
} from '@/modules/workspace/utils/workspaceUrlUtils';
import { workspaceUtils } from '@/modules/workspace/utils/workspaceUtils';
import type { INavigationLink } from '@/shared/components/navigation';

class NavigationWorkspaceUtils {
    /**
     * URL of the wallet's to-dos in a workspace, scoped like the section links.
     * @param params - Workspace selection of the current URL, carried by the link.
     * @returns The URL of the To do page.
     */
    getTodosUrl = (params: IWorkspaceUrlParams): string =>
        workspaceUrlUtils.getSectionUrl('todos', params);

    /**
     * Navigation links of the scope: the sections, aggregated over it, and the pages of the account in scope.
     *
     * The section links carry the workspace selection as the URL has it, so a tab change keeps the reader on the
     * workspace and the scope being looked at. They are built from the URL alone, so the navigation is complete on the
     * first paint, before the workspace is read.
     *
     * The permissions and settings pages belong to an account, so their links lead to the pages of the account in
     * scope, and are hidden on "All accounts", for a scope naming no account, and for an account type without them.
     * @param params - Workspace selection of the current URL, carried by the links.
     * @param accountType - Type of the account in scope, undefined for "All accounts" or while the workspace read has
     * not told it yet. It decides the links served for some scopes alone (`workspaceUtils.isSectionServed`):
     * proposals, permissions and settings.
     * @returns The navigation links.
     */
    buildLinks = (
        params: IWorkspaceUrlParams,
        accountType?: WorkspaceAccountType,
    ): INavigationLink[] => {
        const scopeAccount = workspaceUrlUtils.parseScope(params.scope);
        const sectionScope = {
            isAllAccounts: params.scope == null,
            accountType,
        };

        const getAccountPageLink = (page: 'permissions' | 'settings') => {
            const isServed =
                scopeAccount != null &&
                workspaceUtils.isSectionServed(page, sectionScope);

            return {
                link:
                    isServed && scopeAccount != null
                        ? workspaceUrlUtils.getAccountUrl(
                              scopeAccount,
                              page,
                              params,
                          )
                        : '',
                hidden: !isServed,
            };
        };

        return [
            {
                label: 'app.application.navigationWorkspace.link.dashboard',
                link: workspaceUrlUtils.getSectionUrl('overview', params),
                icon: IconType.APP_DASHBOARD,
                order: 100,
            },
            {
                label: 'app.application.navigationWorkspace.link.proposals',
                link: workspaceUrlUtils.getSectionUrl('proposals', params),
                icon: IconType.APP_PROPOSALS,
                order: 200,
                hidden: !workspaceUtils.isSectionServed(
                    'proposals',
                    sectionScope,
                ),
            },
            {
                label: 'app.application.navigationWorkspace.link.transactions',
                link: workspaceUrlUtils.getSectionUrl('transactions', params),
                icon: IconType.APP_TRANSACTIONS,
                order: 300,
            },
            {
                label: 'app.application.navigationWorkspace.link.assets',
                link: workspaceUrlUtils.getSectionUrl('assets', params),
                icon: IconType.APP_ASSETS,
                order: 400,
            },
            {
                label: 'app.application.navigationWorkspace.link.members',
                link: workspaceUrlUtils.getSectionUrl('members', params),
                icon: IconType.APP_MEMBERS,
                order: 500,
            },
            {
                label: 'app.application.navigationWorkspace.link.permissions',
                icon: IconType.APP_PERMISSIONS,
                order: 600,
                ...getAccountPageLink('permissions'),
            },
            {
                label: 'app.application.navigationWorkspace.link.accountSettings',
                icon: IconType.SETTINGS,
                order: 700,
                ...getAccountPageLink('settings'),
            },
        ];
    };
}

export const navigationWorkspaceUtils = new NavigationWorkspaceUtils();
