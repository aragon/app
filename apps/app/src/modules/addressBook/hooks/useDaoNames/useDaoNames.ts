'use client';

import { notifyManager, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useWorkspaceAccounts } from '@/modules/workspace/api/workspaceQueryService';
import type { IWorkspace } from '@/modules/workspace/api/workspaceService';
import {
    DaoServiceKey,
    type IDao,
    PluginInterfaceType,
} from '@/shared/api/daoService';
import { daoUtils } from '@/shared/utils/daoUtils';
import {
    addressBookUtils,
    type IEntityName,
} from '../../utils/addressBookUtils';

const isRouteDao = (dao: IDao, network: string, addressOrEns: string) =>
    dao.network === network &&
    (dao.address.toLowerCase() === addressOrEns.toLowerCase() ||
        dao.ens === addressOrEns);

/**
 * The DAO of the route, read from the query cache that its layout fills. Never fetches: the root provider sits above
 * the layout, and an ENS route gives no DAO ID to fetch with.
 */
const useRouteDao = (network?: string, addressOrEns?: string) => {
    const queryCache = useQueryClient().getQueryCache();
    // Batched as React Query notifies its own observers: a cache event fired while a child renders (a query it mounts)
    // reaches the store after that render, never inside it.
    const subscribe = useCallback(
        (listener: () => void) =>
            queryCache.subscribe(notifyManager.batchCalls(listener)),
        [queryCache],
    );
    const getRouteDao = () =>
        network == null || addressOrEns == null
            ? undefined
            : queryCache
                  .findAll({ queryKey: [DaoServiceKey.DAO] })
                  .map((query) => query.state.data as IDao | undefined)
                  .find(
                      (dao) =>
                          dao != null && isRouteDao(dao, network, addressOrEns),
                  );

    return useSyncExternalStore(subscribe, getRouteDao, getRouteDao);
};

/**
 * Names of the DAOs and plugins the app has loaded, for the DAO tier of the address book: the route's DAO and its
 * plugins, and, on a page of a workspace, the DAO accounts of that workspace. The route DAO comes from the cache, with no
 * request. The accounts go through the same query as the account lists: on a page that shows no account
 * list, that is one request, cached for five minutes. A name is self-reported unless its address is an account of the
 * current workspace; a plugin name always is. The route DAO waits for the workspaces, so it never shows marked first.
 * @param workspaces The workspaces, undefined while they load.
 * @param workspaceId The workspace of the page, if any.
 */
export const useDaoNames = (
    workspaces: IWorkspace[] | undefined,
    workspaceId?: string,
): IEntityName[] => {
    // Null outside the App Router, e.g. in tests that do not mock the route.
    const params = useParams<{ network?: string; addressOrEns?: string }>();
    const dao = useRouteDao(params?.network, params?.addressOrEns);

    const current =
        workspaces == null
            ? undefined
            : addressBookUtils.getCurrentWorkspace(workspaces, workspaceId);
    // Only the workspace of the page: the default one must not cost a request on every page.
    const accounts =
        current != null && current.id === workspaceId
            ? current.accounts
            : undefined;
    const { data: accountInfos } = useWorkspaceAccounts(
        {
            body: {
                accounts: (accounts ?? []).map(({ network, address }) => ({
                    network,
                    address,
                })),
            },
        },
        { enabled: (accounts ?? []).length > 0 },
    );

    return useMemo(() => {
        const names: IEntityName[] = [];

        if (dao != null && workspaces != null) {
            const isAccount = (current?.accounts ?? []).some(
                (account) =>
                    account.network === dao.network &&
                    account.address.toLowerCase() === dao.address.toLowerCase(),
            );
            names.push({
                address: dao.address,
                network: dao.network,
                name: dao.name,
                isSelfReported: !isAccount,
            });
            // A Safe plugin has no name of its own, only its short address.
            for (const plugin of dao.plugins) {
                if (plugin.interfaceType !== PluginInterfaceType.SAFE) {
                    names.push({
                        address: plugin.address,
                        network: dao.network,
                        name: daoUtils.getPluginName(plugin),
                        isSelfReported: true,
                    });
                }
            }
        }

        for (const info of accountInfos ?? []) {
            if (info.name) {
                names.push({
                    address: info.address,
                    network: info.network,
                    name: info.name,
                    isSelfReported: false,
                });
            }
        }

        return names;
    }, [dao, workspaces, current, accountInfos]);
};
