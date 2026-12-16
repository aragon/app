import { notFound, redirect } from 'next/navigation-server';
import { cache } from 'react';
import type { Network } from '@/shared/api/daoService';
import type {
    IPageSearchParams,
    IWorkspaceAccountPageParams,
} from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import {
    type IWorkspaceAccountInfo,
    workspaceQueryService,
} from '../../api/workspaceQueryService';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { WorkspaceAccountState } from '../../constants/workspaceAccountState';
import { type WorkspaceSection, workspaceUrlUtils } from '../workspaceUrlUtils';
import { workspaceUtils } from '../workspaceUtils';

export interface IWorkspaceAccountLookup {
    /**
     * Entry of the workspace accounts API for the account, undefined when the lookup threw.
     */
    accountInfo?: IWorkspaceAccountInfo;
    /**
     * What the lookup says the account is (`workspaceUtils.resolveAccountState`), undefined when it could not tell.
     */
    accountState?: WorkspaceAccountState;
}

export interface IWorkspaceScopeAccount {
    /**
     * ID of the account, the `scope` value as the URL spells it.
     */
    accountId: string;
    /**
     * Network of the account.
     */
    network: Network;
    /**
     * Address of the account, as the URL spells it.
     */
    address: string;
    /**
     * Type of the account.
     */
    type: WorkspaceAccountType;
}

class WorkspaceAccountInfoUtils {
    /**
     * ID of the account on the path of an account page, `{network}-{address}` with the address as the URL spells it.
     * @param params - Route parameters of the account page.
     * @returns The account ID.
     */
    getAccountId = (params: IWorkspaceAccountPageParams): string =>
        `${params.network}-${params.address}`;

    /**
     * Whether an account ID is a supported network and an address, the check bot-probed URLs fail. Not strict about
     * the checksum: the backend accepts any casing.
     * @param accountId - ID of the account on the route, `{network}-{address}`.
     * @returns True when the ID can name an account.
     */
    isValidAccountId = (accountId: string): boolean =>
        workspaceUtils.parseAccountId(accountId) != null;

    /**
     * Looks the account of an account-scoped route up in the workspace accounts API. Never throws: a malformed ID
     * resolves to `NOT_FOUND` without a request, a failed lookup to `NOT_FOUND` on a 404 and `UNAVAILABLE` otherwise.
     *
     * React `cache` makes it one POST per server request however many readers ask (Next.js does not memoize a POST);
     * outside a server render it does not memoize.
     * @param accountId - ID of the account on the route, `{network}-{address}`, used with its casing untouched.
     * @returns The account info and its state.
     */
    resolveAccount = cache(
        async (accountId: string): Promise<IWorkspaceAccountLookup> => {
            const networkAddress = workspaceUtils.parseAccountId(accountId);

            if (networkAddress == null) {
                return {
                    accountInfo: undefined,
                    accountState: WorkspaceAccountState.NOT_FOUND,
                };
            }

            try {
                const accountInfos = await workspaceQueryService.getAccounts({
                    body: { accounts: [networkAddress] },
                });
                // The lookup names a single account, so its only entry is that account.
                const accountInfo = accountInfos[0];

                return {
                    accountInfo,
                    accountState:
                        workspaceUtils.resolveAccountState(accountInfo),
                };
            } catch (error: unknown) {
                return {
                    accountInfo: undefined,
                    accountState: workspaceUtils.resolveAccountState(
                        undefined,
                        error,
                    ),
                };
            }
        },
    );

    /**
     * Type of the account of an account-scoped route, read from the cached `resolveAccount`. Calls `notFound()` for an
     * address that is neither an indexed DAO nor a Safe and throws when the lookup cannot place the account, so callers
     * get a `WorkspaceAccountType` with no unknown case to switch over exhaustively.
     * @param accountId - ID of the account on the route, `{network}-{address}`.
     * @returns The type of the account.
     */
    resolveAccountType = async (
        accountId: string,
    ): Promise<WorkspaceAccountType> => {
        const { accountInfo, accountState } =
            await this.resolveAccount(accountId);

        if (accountState === WorkspaceAccountState.NOT_FOUND) {
            notFound();
        }

        const accountType = workspaceUtils.getAccountType(accountInfo);

        if (accountType == null) {
            throw new Error(
                `workspaceAccountInfoUtils: the account could not be verified (${accountState ?? 'no answer'}).`,
            );
        }

        return accountType;
    };

    /**
     * Fails the route with `notFound()` unless the account of an account-scoped route is a DAO: for the account pages
     * a DAO alone has (member, process and policy details), which sit where `WorkspaceSectionGuard` cannot tell the
     * types apart. Read like `resolveAccountType`, so it also 404s an unknown address and throws when the lookup cannot
     * place the account.
     * @param accountId - ID of the account on the route, `{network}-{address}`.
     */
    resolveDaoAccount = async (accountId: string): Promise<void> => {
        const accountType = await this.resolveAccountType(accountId);

        switch (accountType) {
            case WorkspaceAccountType.SAFE:
                return notFound();
            case WorkspaceAccountType.DAO:
                return;
            default:
                return accountType satisfies never;
        }
    };

    /**
     * Resolves the `scope` of a section page, which the page branches on: undefined for "All accounts", otherwise the
     * account it names. Redirects when the URL cannot be served as it is:
     * - a malformed scope, or one naming an address that is neither a DAO nor a Safe, goes to the same section without
     *   it, keeping `ws` and the other parameters (ADR Q3);
     * - an account whose type lacks the section (a Safe on `/proposals`) goes to its overview, keeping `ws` and `scope`.
     *
     * Throws when the lookup cannot place the account, for the error boundary to catch.
     * @param section - Section of the page.
     * @param searchParams - Search parameters of the page.
     * @returns The account in scope, or undefined for "All accounts".
     */
    resolveSectionScope = async (
        section: WorkspaceSection,
        searchParams: IPageSearchParams,
    ): Promise<IWorkspaceScopeAccount | undefined> => {
        const { ws, scope } = workspaceUrlUtils.getUrlParams(searchParams);

        if (scope == null) {
            return undefined;
        }

        const { accountInfo, accountState } = await this.resolveAccount(scope);

        if (accountState === WorkspaceAccountState.NOT_FOUND) {
            redirect(
                workspaceUrlUtils.withWorkspaceParams(
                    `/${section}?${this.toQueryString(searchParams)}`,
                    { ws },
                ),
            );
        }

        const type = workspaceUtils.getAccountType(accountInfo);

        if (type == null) {
            throw new Error(
                `workspaceAccountInfoUtils: the account in scope could not be verified (${accountState ?? 'no answer'}).`,
            );
        }

        if (
            !workspaceUtils.isSectionServed(section, {
                isAllAccounts: false,
                accountType: type,
            })
        ) {
            redirect(
                workspaceUrlUtils.getSectionUrl('overview', { ws, scope }),
            );
        }

        const { network, address } = daoUtils.parseDaoId(scope);

        return { accountId: scope, network, address, type };
    };

    /**
     * Query string of the search parameters of a page, a repeated parameter kept with all its values.
     */
    private toQueryString = (searchParams: IPageSearchParams): string => {
        const query = new URLSearchParams();

        for (const [key, value] of Object.entries(searchParams)) {
            const values = Array.isArray(value) ? value : [value];

            for (const item of values) {
                if (item != null) {
                    query.append(key, item);
                }
            }
        }

        return query.toString();
    };
}

export const workspaceAccountInfoUtils = new WorkspaceAccountInfoUtils();
