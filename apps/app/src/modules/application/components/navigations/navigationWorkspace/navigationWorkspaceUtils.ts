import { IconType } from '@aragon/gov-ui-kit';
import type { WorkspaceAccountType } from '@/modules/workspace/api/workspaceService';
import {
    type IWorkspaceUrlParams,
    workspaceUrlUtils,
} from '@/modules/workspace/utils/workspaceUrlUtils';
import { workspaceUtils } from '@/modules/workspace/utils/workspaceUtils';
import type { INavigationLink } from '@/shared/components/navigation';

export interface INavigationWorkspaceTodos {
    /**
     * Whether a wallet is connected. To-dos belong to the wallet, so the link is hidden without one.
     */
    isConnected: boolean;
    /**
     * Number of to-dos waiting on the wallet, shown as the badge of the link when above zero.
     */
    count: number;
}

class NavigationWorkspaceUtils {
    /**
     * Links of the wallet's inbox in a workspace: its to-dos, scoped like the section links. To-dos belong to the
     * connected wallet, so the link is hidden without one, which hides the whole group, and carries the number
     * waiting as its badge.
     * @param params - Workspace selection of the current URL, carried by the link.
     * @param todos - Connection state and number of to-dos waiting.
     * @returns The navigation links.
     */
    buildInboxLinks = (
        params: IWorkspaceUrlParams,
        todos: INavigationWorkspaceTodos,
    ): INavigationLink[] => [
        {
            label: 'app.application.navigationWorkspace.link.todos',
            link: workspaceUrlUtils.getSectionUrl('todos', params),
            icon: IconType.CHECKMARK,
            order: 100,
            hidden: !todos.isConnected,
            badge: todos.count > 0 ? todos.count.toString() : undefined,
        },
    ];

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

    /**
     * Navigation links of the workspace itself, rather than of the scope. They carry the scope, so going back to a
     * section from them keeps it.
     * @param workspaceId - ID of the workspace to build the links for.
     * @param scope - Scope of the current URL, if any.
     * @returns The navigation links.
     */
    buildWorkspaceLinks = (
        workspaceId: string,
        scope?: string,
    ): INavigationLink[] => [
        {
            label: 'app.application.navigationWorkspace.link.admin',
            link: workspaceUrlUtils.getWorkspacePageUrl(
                workspaceId,
                'settings',
                { scope },
            ),
            icon: IconType.SETTINGS,
            order: 100,
        },
    ];
}

export const navigationWorkspaceUtils = new NavigationWorkspaceUtils();
