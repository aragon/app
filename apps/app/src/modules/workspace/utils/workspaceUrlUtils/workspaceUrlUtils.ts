import { getAddress } from 'viem';
import type { IProposal } from '@/modules/governance/api/governanceService';
import type { IDaoPlugin, Network } from '@/shared/api/daoService';
import type { IPageSearchParams } from '@/shared/types';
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
export const workspaceSections = [
    'overview',
    'todos',
    'proposals',
    'members',
    'assets',
    'transactions',
] as const;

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
 * Builds every internal workspace URL (ADR `docs/projectDocs/workspaceRoutingV2.md`).
 *
 * The workspace and the account selection live on the query, so every link has to carry them on, or a click drops
 * the selection. The builders take them exactly as the current URL has them: they never add the default `ws` and never
 * normalise either value, so a link changes the selection only where it means to.
 */
class WorkspaceUrlUtils {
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
     * URL of the page of a proposal, under the account the proposal belongs to: the DAO, or its linked account.
     * @param proposal - Network and address of the DAO the proposal belongs to.
     * @param slug - Slug of the proposal, as `proposalUtils.getProposalSlug` builds it.
     * @param params - Workspace selection to carry.
     * @returns The proposal URL, e.g. `/account/{network}/{checksumAddress}/proposals/{slug}?ws=…&scope=…`.
     */
    getProposalUrl = (
        proposal: Pick<IProposal, 'network' | 'daoAddress'>,
        slug: string,
        params?: IWorkspaceUrlParams,
    ): string =>
        this.getAccountUrl(
            { network: proposal.network, address: proposal.daoAddress },
            `proposals/${slug}`,
            params,
        );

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
