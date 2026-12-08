// biome-ignore lint/style/noRestrictedImports: getMemberUrl also runs on server pages (member details redirect), where the gov-ui-kit client shim breaks; called with { strict: false } below.
import { getAddress, isAddress } from 'viem';
import type { IDao, IDaoPlugin, Network } from '@/shared/api/daoService';
import {
    type DaoRoute,
    workspaceSections,
} from '@/shared/hooks/useDaoRoute/daoRoute';
import type { IPageSearchParams } from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import {
    type IWorkspaceNetworkAddress,
    workspaceUtils,
} from '../workspaceUtils';

/**
 * Query parameter naming the workspace a page runs in. Absent means the default workspace, the first one of the
 * registry.
 */
export const workspaceParam = 'ws';

/**
 * Query parameter naming the account the workspace selector is scoped to, `{network}-{address}`. Absent means
 * "All accounts".
 */
export const scopeParam = 'scope';

/**
 * Sections served at the root, `/{section}?ws&scope`, each aggregated over the scope.
 */
export { workspaceSections };

export type WorkspaceSection = (typeof workspaceSections)[number];

/**
 * Pages of a workspace itself, `/workspace/{workspaceId}/{page}`.
 */
export type WorkspacePage = 'settings';

/**
 * The workspace selection a URL carries.
 */
export interface IWorkspaceUrlParams {
    /**
     * ID of the workspace, undefined for the default one.
     */
    ws?: string;
    /**
     * Account the selector is scoped to, `{network}-{address}`, undefined for "All accounts".
     */
    scope?: string;
}

/**
 * Query parameters added to a URL next to the workspace selection. An undefined value is left out.
 */
export type WorkspaceUrlQuery = Record<string, string | undefined>;

/**
 * Options of a member URL.
 */
export interface IWorkspaceMemberUrlOptions {
    /**
     * Account for the DAO page, e.g. the DAO with its ENS name; defaults to the account of the member.
     */
    legacyAccount?: Parameters<typeof daoUtils.getDaoUrl>[0];
    /**
     * Body to read the membership under, if known.
     */
    body?: string;
}

/**
 * Account a DAO or workspace account page belongs to: the DAO page takes its ENS name when it has one.
 */
export type WorkspaceDaoAccount = IWorkspaceNetworkAddress &
    Partial<Pick<IDao, 'ens'>>;

/**
 * Builds an entity or wizard page under the account that owns it: a `string` for a given account, undefined without
 * one, e.g. while the DAO loads.
 */
export interface IGetDaoAccountUrl {
    (
        route: DaoRoute,
        account: WorkspaceDaoAccount,
        path: string,
        query?: WorkspaceUrlQuery,
    ): string;
    (
        route: DaoRoute,
        account: WorkspaceDaoAccount | undefined,
        path: string,
        query?: WorkspaceUrlQuery,
    ): string | undefined;
}

/**
 * Builds every internal workspace URL (ADR `docs/projectDocs/workspaceRoutingV2.md`).
 *
 * The workspace and the account selection live on the query, so every link has to carry them on, or a click drops
 * the selection. The builders take them exactly as the current URL has them: they never add the default `ws` and never
 * normalise either value, so a link changes the selection only where it means to.
 */
class WorkspaceUrlUtils {
    /**
     * URL of an entity or wizard page under the account that owns it: the account page on a workspace route, the DAO
     * page on a DAO route. Cast to `IGetDaoAccountUrl`, whose overloads return a string when an account is given,
     * which both branches guarantee.
     * @param route - Route the link is built on.
     * @param account - Account the page belongs to; undefined while it loads, which links nowhere.
     * @param path - Path below the account, e.g. `settings`.
     * @param query - Other query parameters of the page, carried on a workspace route only.
     * @returns The page URL, undefined without an account.
     */
    getDaoAccountUrl: IGetDaoAccountUrl = ((
        route: DaoRoute,
        account: WorkspaceDaoAccount | undefined,
        path: string,
        query?: WorkspaceUrlQuery,
    ): string | undefined => {
        if (account == null) {
            return undefined;
        }

        return route.kind === 'workspace'
            ? this.getAccountUrl(account, path, route, query)
            : daoUtils.getDaoUrl(account, path);
    }) as IGetDaoAccountUrl;

    /**
     * URL of the page of a member of an account.
     *
     * The body the membership is read under travels as `members` on both routes (`daoUtils.withMemberTab` on the DAO
     * page; the workspace page hands it to the DAO page), as the tab ID of the body (`daoUtils.getPluginTabId`) or its
     * plain address. It is kept apart from `vote`, the tab of the member page's vote list, which opens on the same body.
     * @param route - Route the link is built on.
     * @param account - Account the member belongs to; on a workspace route its address must be valid, as it is
     * checksummed.
     * @param address - Address of the member; a workspace route links nowhere for an invalid one.
     * @param options - Account for the DAO page and body to read the membership under.
     * @returns The member URL, undefined when there is none to link to.
     */
    getMemberUrl = (
        route: DaoRoute,
        account: IWorkspaceNetworkAddress,
        address: string,
        options: IWorkspaceMemberUrlOptions = {},
    ): string | undefined => {
        const { legacyAccount = account, body } = options;

        if (route.kind === 'dao') {
            return daoUtils.withMemberTab(
                daoUtils.getDaoUrl(legacyAccount, `members/${address}`),
                body,
            );
        }
        return isAddress(address, { strict: false })
            ? this.getAccountUrl(
                  account,
                  `members/${getAddress(address)}`,
                  route,
                  { members: body },
              )
            : undefined;
    };

    /**
     * URL of a list: the section of the workspace, aggregated over the selection, or the page of the DAO.
     * @param route - Route the link is built on.
     * @param section - Section of the workspace; the overview is the dashboard of a DAO.
     * @param dao - DAO of the list, for the DAO page.
     * @param query - Other query parameters of the page, e.g. the selected tab.
     * @returns The list URL, undefined on a DAO route without a DAO.
     */
    getDaoSectionUrl = (
        route: DaoRoute,
        section: WorkspaceSection,
        dao?: Pick<IDao, 'network' | 'address'> & Partial<Pick<IDao, 'ens'>>,
        query?: WorkspaceUrlQuery,
    ): string | undefined => {
        if (route.kind === 'workspace') {
            return this.getSectionUrl(section, route, query);
        }

        const daoUrl = daoUtils.getDaoUrl(
            dao,
            section === 'overview' ? 'dashboard' : section,
        );

        return daoUrl == null ? undefined : this.buildUrl(daoUrl, {}, query);
    };

    /**
     * URL of the overview of a given DAO: its dashboard on a DAO route; inside a workspace, the overview scoped to that
     * DAO, keeping the workspace. Unlike `getDaoSectionUrl`, which keeps the current scope, it opens the DAO itself, so
     * a DAO the workspace does not hold opens as an external account, which the banner offers to add (ADR, "Scope").
     * @param route - Route the link is built on.
     * @param dao - DAO to open; on a workspace route its address must be valid, as it is checksummed.
     * @returns The DAO overview URL.
     */
    getDaoOverviewUrl = (
        route: DaoRoute,
        dao: IWorkspaceNetworkAddress & Partial<Pick<IDao, 'ens'>>,
    ): string =>
        route.kind === 'workspace'
            ? this.getSectionUrl('overview', {
                  ws: route.ws,
                  scope: this.buildScope(dao),
              })
            : daoUtils.getDaoUrl(dao, 'dashboard')!;

    /**
     * Route of a workspace page rendered on the server, which cannot read the route of the client.
     * @param searchParams - Search parameters of the page.
     * @returns The workspace route, with the selection of the page.
     */
    getWorkspaceRoute = (searchParams: IPageSearchParams): DaoRoute => ({
        kind: 'workspace',
        ...this.getUrlParams(searchParams),
    });

    /**
     * URL of a section, aggregated over the scope.
     * @param section - Section of the workspace, e.g. `proposals`.
     * @param params - Workspace selection to carry.
     * @param query - Other query parameters of the page.
     * @returns The section URL, e.g. `/proposals?ws=…&scope=…`.
     */
    getSectionUrl = (
        section: WorkspaceSection,
        params?: IWorkspaceUrlParams,
        query?: WorkspaceUrlQuery,
    ): string => this.buildUrl(`/${section}`, params, query);

    /**
     * URL of an account page. Account pages are independent of the workspace: the account is on the path, the
     * selection is only carried on.
     * @param account - Network and address of the account; the address must be valid, as it is checksummed.
     * @param path - Path below the account, e.g. `proposals/{slug}`; undefined for the account itself.
     * @param params - Workspace selection to carry.
     * @param query - Other query parameters of the page.
     * @returns The account page URL, e.g. `/account/{network}/{checksumAddress}/settings?ws=…&scope=…`.
     */
    getAccountUrl = (
        account: IWorkspaceNetworkAddress,
        path?: string,
        params?: IWorkspaceUrlParams,
        query?: WorkspaceUrlQuery,
    ): string => {
        const { network, address } = account;
        const accountPath = `/account/${network}/${getAddress(address)}`;
        const pathname = path != null ? `${accountPath}/${path}` : accountPath;

        return this.buildUrl(pathname, params, query);
    };

    /**
     * Value of the proposals filter parameter naming a process on the workspace proposals page. The network is part
     * of it, as the same address is a different plugin on another chain.
     * @param network - Network of the DAO the process is installed on.
     * @param plugin - The process plugin.
     * @returns The tab ID, `{network}-{address}-{slug}`.
     */
    getProposalTabId = (
        network: Network,
        plugin: Pick<IDaoPlugin, 'address' | 'slug'>,
    ): string => `${network}-${plugin.address}-${plugin.slug}`;

    /**
     * URL of a page of a workspace itself. The workspace is on the path, so only the scope is carried.
     * @param workspaceId - ID of the workspace.
     * @param page - Page of the workspace.
     * @param params - Scope to carry.
     * @returns The workspace page URL, e.g. `/workspace/{workspaceId}/settings?scope=…`.
     */
    getWorkspacePageUrl = (
        workspaceId: string,
        page: WorkspacePage,
        params?: Pick<IWorkspaceUrlParams, 'scope'>,
    ): string =>
        this.buildUrl(`/workspace/${workspaceId}/${page}`, {
            scope: params?.scope,
        });

    /**
     * Whether a path segment is a section served at the root.
     * @param segment - Path segment, if any.
     * @returns True when the segment is a section.
     */
    isSection = (segment?: string): segment is WorkspaceSection =>
        (workspaceSections as readonly (string | undefined)[]).includes(
            segment,
        );

    /**
     * Section a workspace page belongs to, which the account selector opens for the new scope: the section itself on a
     * section page, and the parent section on an account page — the proposals for a proposal, the members for a
     * member, the overview for any other page of the account (settings, permissions).
     * @param pathname - Pathname of a workspace page.
     * @returns The section, or undefined for a path that is neither a section nor an account page.
     */
    getPathSection = (pathname: string): WorkspaceSection | undefined => {
        const [base, , , page] = pathname
            .split('/')
            .filter((segment) => segment !== '');

        if (this.isSection(base)) {
            return base;
        }

        if (base !== 'account') {
            return undefined;
        }

        return page === 'proposals' || page === 'members' ? page : 'overview';
    };

    /**
     * ID of the workspace on the path of a page of a workspace itself, `/workspace/{workspaceId}/{page}`.
     * @param pathname - Pathname of a page.
     * @returns The workspace ID, or undefined for any other page.
     */
    getPathWorkspaceId = (pathname: string): string | undefined => {
        const [base, workspaceId, page] = pathname
            .split('/')
            .filter((segment) => segment !== '');

        return base === 'workspace' && page != null ? workspaceId : undefined;
    };

    /**
     * Sets the workspace selection of a URL built elsewhere, keeping its path, its other query parameters and its
     * hash. A value left undefined is removed from the URL.
     * @param url - Internal URL, e.g. `/account/{network}/{address}/proposals/{slug}?vote=…`.
     * @param params - Workspace selection the URL gets.
     * @returns The URL with the given selection.
     */
    withWorkspaceParams = (
        url: string,
        params: IWorkspaceUrlParams,
    ): string => {
        const [urlWithoutHash, hash] = this.splitOnce(url, '#');
        const [pathname, search] = this.splitOnce(urlWithoutHash, '?');

        const searchParams = new URLSearchParams(search);
        searchParams.delete(workspaceParam);
        searchParams.delete(scopeParam);
        this.setParams(searchParams, {
            [workspaceParam]: params.ws,
            [scopeParam]: params.scope,
        });

        const query = searchParams.toString();
        const urlWithQuery = query !== '' ? `${pathname}?${query}` : pathname;

        return hash != null ? `${urlWithQuery}#${hash}` : urlWithQuery;
    };

    /**
     * Parses a `scope` value (`workspaceUtils.parseAccountId`).
     * @param scope - Value of the `scope` query parameter, if any.
     * @returns The network and address it names, or undefined when it names none.
     */
    parseScope = (scope?: string): IWorkspaceNetworkAddress | undefined =>
        scope == null ? undefined : workspaceUtils.parseAccountId(scope);

    /**
     * Builds the `scope` value of an account.
     * @param account - Network and address of the account; the address must be valid, as it is checksummed.
     * @returns The scope, `{network}-{checksumAddress}`.
     */
    buildScope = (account: IWorkspaceNetworkAddress): string =>
        workspaceUtils.buildAccountId(account);

    /**
     * Reads the workspace selection from the search parameters of a server page. A repeated parameter reads as its
     * first value, like `URLSearchParams.get` on the client.
     * @param searchParams - Search parameters of the page.
     * @returns The workspace selection.
     */
    getUrlParams = (searchParams: IPageSearchParams): IWorkspaceUrlParams => ({
        ws: this.getFirstValue(searchParams[workspaceParam]),
        scope: this.getFirstValue(searchParams[scopeParam]),
    });

    /**
     * Builds an internal URL, the workspace selection first and the other query parameters after it.
     */
    private buildUrl = (
        pathname: string,
        params?: IWorkspaceUrlParams,
        query?: WorkspaceUrlQuery,
    ): string => {
        const searchParams = new URLSearchParams();
        this.setParams(searchParams, {
            [workspaceParam]: params?.ws,
            [scopeParam]: params?.scope,
            ...query,
        });

        const search = searchParams.toString();

        return search !== '' ? `${pathname}?${search}` : pathname;
    };

    /**
     * Sets every defined value on the search parameters, leaving undefined ones out.
     */
    private setParams = (
        searchParams: URLSearchParams,
        values: WorkspaceUrlQuery,
    ) => {
        for (const [key, value] of Object.entries(values)) {
            if (value != null) {
                searchParams.set(key, value);
            }
        }
    };

    /**
     * Splits a value on the first occurrence of the separator, the second part undefined when there is none.
     */
    private splitOnce = (
        value: string,
        separator: string,
    ): [string, string | undefined] => {
        const index = value.indexOf(separator);

        return index === -1
            ? [value, undefined]
            : [value.slice(0, index), value.slice(index + 1)];
    };

    /**
     * First value of a search parameter that may be repeated.
     */
    private getFirstValue = (value?: string | string[]): string | undefined =>
        Array.isArray(value) ? value[0] : value;
}

export const workspaceUrlUtils = new WorkspaceUrlUtils();
