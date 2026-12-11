'use client';

import { useQueries } from '@tanstack/react-query';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import {
    type IWorkspaceAccountValuation,
    workspaceAccountValuationsOptions,
    workspaceAccountValuationsRequestLimit,
} from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { workspaceUtils } from '../../utils/workspaceUtils';

export interface IUseWorkspaceSafeValuationsParams {
    /**
     * Accounts to value. Only the Safes on a mainnet are read: DAOs are valued by the indexer, a testnet has no value.
     */
    accounts: IWorkspaceAccount[];
    /**
     * Whether to read the values, e.g. false while the accounts are still being listed.
     * @default true
     */
    enabled?: boolean;
}

export interface IUseWorkspaceSafeValuationsResult {
    /**
     * Valuations read so far, by account ID. An account whose value could not be read is absent or `unavailable`.
     */
    valuations: Record<string, IWorkspaceAccountValuation>;
    /**
     * Whether a request is still being read.
     */
    isPending: boolean;
}

/**
 * Total value of the Safes among the given accounts. Each address can cost a paid provider call, so the request is
 * built from the whole account list, not from what a search shows, to keep its key stable while the user types, and
 * is sent in chunks the backend accepts.
 *
 * A failed read leaves the value out: it never blocks anything that reads the accounts.
 */
export const useWorkspaceSafeValuations = (
    params: IUseWorkspaceSafeValuationsParams,
): IUseWorkspaceSafeValuationsResult => {
    const { accounts, enabled = true } = params;

    // Sorted, so the same Safes in another order read the same query.
    const refs = [
        ...new Map(
            accounts
                .filter(
                    ({ type, network }) =>
                        type === WorkspaceAccountType.SAFE &&
                        !networkDefinitions[network].testnet,
                )
                .map(({ network, address }) => [
                    workspaceUtils.buildAccountId({ network, address }),
                    { network, address },
                ]),
        ),
    ]
        .sort(([idA], [idB]) => idA.localeCompare(idB))
        .map(([, ref]) => ref);

    const chunks = Array.from(
        {
            length: Math.ceil(
                refs.length / workspaceAccountValuationsRequestLimit,
            ),
        },
        (_, index) =>
            refs.slice(
                index * workspaceAccountValuationsRequestLimit,
                (index + 1) * workspaceAccountValuationsRequestLimit,
            ),
    );

    return useQueries({
        queries: chunks.map((chunk) =>
            workspaceAccountValuationsOptions(
                { body: { accounts: chunk } },
                { enabled },
            ),
        ),
        combine: (results) => ({
            valuations: Object.fromEntries(
                results
                    .flatMap(({ data }) => data ?? [])
                    .map((valuation) => [
                        workspaceUtils.buildAccountId(valuation),
                        valuation,
                    ]),
            ),
            isPending: results.some(({ isLoading }) => isLoading),
        }),
    });
};
