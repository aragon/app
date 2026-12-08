import type { Network } from '@/shared/api/daoService';

/**
 * Account a page belongs to, as its path names it.
 */
export interface IDaoRouteAccount {
    /**
     * Network of the account.
     */
    network: Network;
    /**
     * Address of the account; an ENS name on a DAO route, which accepts either.
     */
    address: string;
}

/**
 * Route family a link is built for, and what the links carry on from it: the workspace selection on a workspace
 * route, and on both the account of the page, when its path names one. A dialog keeps the route it was opened on, so
 * its links match the page it was opened from even after a navigation.
 */
export type DaoRoute =
    | { kind: 'dao'; account?: IDaoRouteAccount }
    | {
          kind: 'workspace';
          ws?: string;
          scope?: string;
          account?: IDaoRouteAccount;
      };

export const workspaceSections = [
    'overview',
    'todos',
    'proposals',
    'members',
    'assets',
    'transactions',
] as const;

/**
 * Account named by the path of a DAO page, `/dao/{network}/{addressOrEns}/…`, or of an account page,
 * `/account/{network}/{address}/…`.
 */
const readAccount = (
    network?: string,
    address?: string,
): IDaoRouteAccount | undefined =>
    network != null && network !== '' && address != null && address !== ''
        ? { network: network as Network, address }
        : undefined;

/** Reads the route family, the selection carried in outgoing links and the account of the page. */
export const readDaoRoute = (
    pathname: string,
    search: Pick<URLSearchParams, 'get'>,
): DaoRoute => {
    const [, base, second, third] = pathname.split('/');

    if (
        base !== 'account' &&
        base !== 'workspace' &&
        !workspaceSections.some((section) => section === base)
    ) {
        const account = base === 'dao' ? readAccount(second, third) : undefined;

        return account == null ? { kind: 'dao' } : { kind: 'dao', account };
    }

    const account = base === 'account' ? readAccount(second, third) : undefined;

    return {
        kind: 'workspace',
        ws: (base === 'workspace' && second) || (search.get('ws') ?? undefined),
        scope: search.get('scope') ?? undefined,
        ...(account != null && { account }),
    };
};
