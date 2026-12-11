import {
    AragonBackendService,
    type IPaginatedResponseMetadata,
} from '@/shared/api/aragonBackendService';

import { apiVersionUtils } from '@/shared/utils/apiVersionUtils';

import type {
    IWorkspaceAccountInfo,
    IWorkspaceAccountSuggestionListResponse,
    IWorkspaceAccountValuation,
    IWorkspaceAssetListResponse,
    IWorkspaceMember,
    IWorkspaceProposalListResponse,
    IWorkspaceTodoResponse,
    IWorkspaceTrackResult,
    IWorkspaceTransaction,
} from './domain';
import { getWorkspaceAccountSuggestions } from './workspaceAccountSuggestionsStandIn';
import type {
    IGetWorkspaceAccountSuggestionsParams,
    IGetWorkspaceAccountsParams,
    IGetWorkspaceAccountValuationsParams,
    IGetWorkspaceAssetListParams,
    IGetWorkspaceMemberListParams,
    IGetWorkspaceProposalListParams,
    IGetWorkspaceTodoParams,
    IGetWorkspaceTransactionsParams,
    ITrackWorkspaceAccountsParams,
    IWorkspaceQueryResponse,
} from './workspaceQueryService.api';

/**
 * Workspace query API.
 *
 * Every endpoint takes the account selection in the request body instead of the URL, therefore they are POST
 * requests. All of them only read data, except `trackAccounts`, an idempotent "make sure these are tracked". They
 * are only available on v2, so the version is forced.
 */
class WorkspaceQueryService extends AragonBackendService {
    private basePaths = {
        accounts: '/workspaces/query/accounts',
        transactions: '/workspaces/query/transactions',
        assetList: '/workspaces/query/assets',
        proposalList: '/workspaces/query/proposals',
        memberList: '/workspaces/query/members',
        todo: '/workspaces/query/todo',
        trackAccounts: '/workspaces/track',
        accountValuations: '/workspaces/query/valuations',
    };

    private get urls() {
        return {
            accounts: apiVersionUtils.buildVersionedUrl(
                this.basePaths.accounts,
                { forceVersion: 'v2' },
            ),
            trackAccounts: apiVersionUtils.buildVersionedUrl(
                this.basePaths.trackAccounts,
                { forceVersion: 'v2' },
            ),
            assetList: apiVersionUtils.buildVersionedUrl(
                this.basePaths.assetList,
                { forceVersion: 'v2' },
            ),
            transactions: apiVersionUtils.buildVersionedUrl(
                this.basePaths.transactions,
                { forceVersion: 'v2' },
            ),
            proposalList: apiVersionUtils.buildVersionedUrl(
                this.basePaths.proposalList,
                { forceVersion: 'v2' },
            ),
            memberList: apiVersionUtils.buildVersionedUrl(
                this.basePaths.memberList,
                { forceVersion: 'v2' },
            ),
            todo: apiVersionUtils.buildVersionedUrl(this.basePaths.todo, {
                forceVersion: 'v2',
            }),
            accountValuations: apiVersionUtils.buildVersionedUrl(
                this.basePaths.accountValuations,
                { forceVersion: 'v2' },
            ),
        };
    }

    /**
     * Accounts suggested to a wallet: the DAOs it deployed or is a member of and the Safes it signs for, ranked.
     * Served by a stand-in until the backend endpoint exists; the stand-in returns everything as one page.
     */
    getAccountSuggestions = (
        params: IGetWorkspaceAccountSuggestionsParams,
    ): Promise<IWorkspaceAccountSuggestionListResponse> =>
        getWorkspaceAccountSuggestions(params);

    /**
     * Reads the total value of the wallet behind each of the given accounts, indexed or not. The value is of the whole
     * address across every chain the provider covers, so the same address on two networks has the same value. A value
     * that cannot be read is reported on its account and never fails the request.
     */
    getAccountValuations = async (
        params: IGetWorkspaceAccountValuationsParams,
    ): Promise<IWorkspaceAccountValuation[]> => {
        const { data } = await this.request<{
            data: IWorkspaceAccountValuation[];
        }>(this.urls.accountValuations, params, { method: 'POST' });

        return data;
    };

    /**
     * Resolves what each of the given addresses is, i.e. an indexed DAO, a Safe or neither.
     */
    getAccounts = async (
        params: IGetWorkspaceAccountsParams,
    ): Promise<IWorkspaceAccountInfo[]> => {
        const { data } = await this.request<{ data: IWorkspaceAccountInfo[] }>(
            this.urls.accounts,
            params,
            { method: 'POST' },
        );

        return data;
    };

    /**
     * Asks the backend to track the given Safes: registers the ones it does not track yet, which queues their first
     * sync, and repairs the ones whose first sync never finished. Idempotent and cheap once every Safe is tracked, so
     * it is called on every workspace open (`useTrackWorkspaceSafes`).
     */
    trackAccounts = async (
        params: ITrackWorkspaceAccountsParams,
    ): Promise<IWorkspaceTrackResult[]> => {
        const { data } = await this.request<{ data: IWorkspaceTrackResult[] }>(
            this.urls.trackAccounts,
            params,
            { method: 'POST' },
        );

        return data;
    };

    /**
     * Fetches the deposits, withdrawals and executions of the given accounts as one list sorted by block timestamp
     * across networks. The lists are merged before being paged, so a single busy account can fill the first pages.
     */
    getTransactions = async (
        params: IGetWorkspaceTransactionsParams,
    ): Promise<IWorkspaceQueryResponse<IWorkspaceTransaction>> =>
        await this.request<IWorkspaceQueryResponse<IWorkspaceTransaction>>(
            this.urls.transactions,
            params,
            { method: 'POST' },
        );

    /**
     * Reads the token balances of the given accounts, grouped by network and token.
     */
    getAssetList = async (
        params: IGetWorkspaceAssetListParams,
    ): Promise<IWorkspaceAssetListResponse> =>
        await this.request<IWorkspaceAssetListResponse>(
            this.urls.assetList,
            params,
            { method: 'POST' },
        );

    /**
     * Reads the indexed proposals of the given accounts, newest first.
     *
     * The response also carries a `pending` block of queued Safe transactions and a coverage report, both of which
     * are dropped here — see `IWorkspaceProposalListResponse`.
     */
    getProposalList = async (
        params: IGetWorkspaceProposalListParams,
    ): Promise<IWorkspaceProposalListResponse> =>
        await this.request<IWorkspaceProposalListResponse>(
            this.urls.proposalList,
            params,
            { method: 'POST' },
        );

    /**
     * Reads the members of the given accounts — governance members of the DAOs and owners of the Safes — merged
     * into one entry per address and network.
     */
    getMemberList = async (
        params: IGetWorkspaceMemberListParams,
    ): Promise<IWorkspaceQueryResponse<IWorkspaceMember>> =>
        await this.request<IWorkspaceQueryResponse<IWorkspaceMember>>(
            this.urls.memberList,
            params,
            { method: 'POST' },
        );

    /**
     * Reads what the given wallet can still act on across the given accounts: the active proposals it can vote on
     * and the live Safe transactions it can sign, each minus what it already did.
     */
    getTodo = async (
        params: IGetWorkspaceTodoParams,
    ): Promise<IWorkspaceTodoResponse> =>
        await this.request<IWorkspaceTodoResponse>(this.urls.todo, params, {
            method: 'POST',
        });

    /**
     * Returns the parameters of the next page of a workspace list endpoint, or undefined on the last one.
     *
     * The inherited `getNextPageParams` cannot be used: it increments `queryParams.page`, while every workspace
     * endpoint carries its pagination in the request body.
     */
    getNextBodyPageParams = <
        TResponse extends { metadata: IPaginatedResponseMetadata },
        TParams extends { body: { pagination?: { page?: number } } },
    >(
        lastPage: TResponse | null,
        _allPages: TResponse[],
        previousParams: TParams,
    ): TParams | undefined => {
        const metadata = lastPage?.metadata;

        if (metadata == null) {
            return;
        }

        const { page, totalPages } = metadata;

        if (page >= totalPages) {
            return;
        }

        return {
            ...previousParams,
            body: {
                ...previousParams.body,
                pagination: {
                    ...previousParams.body.pagination,
                    page: page + 1,
                },
            },
        };
    };
}

export const workspaceQueryService = new WorkspaceQueryService();
