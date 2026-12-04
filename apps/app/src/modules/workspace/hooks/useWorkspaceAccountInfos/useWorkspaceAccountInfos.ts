'use client';

import { useMemo } from 'react';
import type { QueryOptions } from '@/shared/types';
import {
    type IWorkspaceAccountInfo,
    type IWorkspaceAccountRef,
    useWorkspaceAccounts,
} from '../../api/workspaceQueryService';

/**
 * The account lookup of every account of a workspace: what each one is, and for a Safe whether the backend tracks and
 * has synced it.
 *
 * Every reader of the workspace's lookup goes through here, so they all send the same request body and share one
 * cached request; each still passes its own options, such as its `refetchInterval`.
 */
export const useWorkspaceAccountInfos = (
    accounts: IWorkspaceAccountRef[] | undefined,
    options?: QueryOptions<IWorkspaceAccountInfo[]>,
) => {
    // Only the reference of an account is sent: a workspace account also carries its registry ID and type.
    const accountRefs = useMemo(
        () =>
            (accounts ?? []).map(({ network, address }) => ({
                network,
                address,
            })),
        [accounts],
    );

    return useWorkspaceAccounts({ body: { accounts: accountRefs } }, options);
};
