import type { TransactionSide } from '@/modules/finance/api/financeService';
import type {
    IOrderedRequest,
    IPaginatedRequest,
    IPaginatedResponse,
    ISearchedRequest,
} from '@/shared/api/aragonBackendService';
import type { Network } from '@/shared/api/daoService';
import type {
    IRequestBodyParams,
    IRequestUrlQueryParams,
} from '@/shared/api/httpService';
import type {
    IWorkspaceAccountRef,
    IWorkspaceCoverage,
    WorkspaceMembershipRole,
    WorkspaceTransactionType,
} from './domain';

/**
 * Maximum number of accounts accepted per request by the workspace query API.
 */
export const workspaceAccountsRequestLimit = 100;

/**
 * Maximum page size accepted by the workspace query API. A bigger value is rejected with a 400.
 */
export const workspaceQueryPageSizeLimit = 50;

/**
 * Pagination of a workspace query request.
 *
 * It travels in the request body like the rest of the request: the endpoints reject query-string parameters with a
 * 400. The infinite queries of this service therefore page through it with
 * {@link WorkspaceQueryService.getNextBodyPageParams} instead of the query-parameter based
 * {@link AragonBackendService.getNextPageParams} every other list of the app uses.
 *
 * Only the sort key of the endpoint being called is accepted, hence the type parameter.
 */
export interface IWorkspaceQueryPagination<TSort extends string = string>
    extends IPaginatedRequest,
        IOrderedRequest,
        ISearchedRequest {
    /**
     * Property to order the results by.
     */
    sort?: TSort;
}

/**
 * Response of the paginated workspace query endpoints.
 */
export interface IWorkspaceQueryResponse<TData>
    extends IPaginatedResponse<TData> {
    /**
     * Per-account report of whether each source could be read. An empty `data` only means "nothing to show" when
     * every entry here is available.
     */
    coverage: IWorkspaceCoverage[];
    /**
     * True when any coverage entry is not available.
     */
    partial: boolean;
}

/**
 * Maximum number of accounts accepted per request by the workspace valuations API, lower than
 * {@link workspaceAccountsRequestLimit} as each address can cost a paid provider call.
 */
export const workspaceAccountValuationsRequestLimit = 50;

export interface IGetWorkspaceAccountValuationsBody {
    /**
     * Accounts to value, max {@link workspaceAccountValuationsRequestLimit}. Matched back by network and address, as the
     * backend removes duplicates and checksums the addresses.
     */
    accounts: IWorkspaceAccountRef[];
}

export interface IGetWorkspaceAccountValuationsParams
    extends IRequestBodyParams<IGetWorkspaceAccountValuationsBody> {}

export interface IGetWorkspaceAccountsBody {
    /**
     * Accounts to resolve. Duplicates are removed and addresses are checksummed by the backend, so the response may
     * be shorter than the request and in a different order — match entries by network and address, never by index.
     */
    accounts: IWorkspaceAccountRef[];
}

export interface IGetWorkspaceAccountsParams
    extends IRequestBodyParams<IGetWorkspaceAccountsBody> {}

export interface ITrackWorkspaceAccountsBody {
    /**
     * Accounts to track, max {@link workspaceAccountsRequestLimit}. Matched back by network and address, as the
     * backend removes duplicates and checksums the addresses.
     */
    accounts: IWorkspaceAccountRef[];
}

export interface ITrackWorkspaceAccountsParams
    extends IRequestBodyParams<ITrackWorkspaceAccountsBody> {}

export interface IGetWorkspaceAccountSuggestionsUrlParams {
    /**
     * Wallet to suggest the accounts of.
     */
    address: string;
}

export interface IGetWorkspaceAccountSuggestionsParams
    extends IRequestUrlQueryParams<
        IGetWorkspaceAccountSuggestionsUrlParams,
        IPaginatedRequest
    > {}

/**
 * Includes the rows of tokens flagged as spam, which are hidden by default.
 *
 */
export interface IWorkspaceAssetListFilters {
    /**
     * Keeps only the accounts on this network for the request. The other accounts drop out of the data and of the
     * coverage.
     */
    network?: Network;
    /**
     * Keeps only this token. Requires `network`, since the same address is a different token on another chain.
     */
    tokenAddress?: string;
    /**
     * Includes spam-flagged tokens in the rows and in the total.
     * @default false
     */
    includeSpam?: boolean;
}

export interface IGetWorkspaceAssetListBody {
    /**
     * Accounts to aggregate. Max 100; duplicates are removed and addresses checksummed by the backend.
     */
    accounts: IWorkspaceAccountRef[];
    /**
     * Filters narrowing the rows inside the selected accounts. They can never add accounts.
     */
    filters?: IWorkspaceAssetListFilters;
    /**
     * Page to read.
     */
    pagination?: IWorkspaceQueryPagination;
}

/**
 * Filters of the transactions request. They narrow the rows within the selected accounts and can never add an
 * account: `network` keeps only the accounts on that network and drops the others from the data and the coverage.
 */
export interface IGetWorkspaceTransactionsFilters {
    /**
     * Keeps only the accounts on this network.
     */
    network?: Network;
    /**
     * Token of the transfers. Requires `network`, as the same address is a different token on another chain.
     */
    tokenAddress?: string;
    /**
     * Sender of the transfers.
     */
    fromAddress?: string;
    /**
     * Receiver of the transfers.
     */
    toAddress?: string;
    /**
     * Direction of the transfers from the point of view of the account.
     */
    side?: TransactionSide;
    /**
     * Kind of rows to return.
     */
    type?: WorkspaceTransactionType;
}

export interface IGetWorkspaceAssetListParams
    extends IRequestBodyParams<IGetWorkspaceAssetListBody> {}

export type WorkspaceTransactionsSort = 'blockTimestamp';

export interface IGetWorkspaceTransactionsBody {
    /**
     * Accounts to aggregate the transactions of, max {@link workspaceAccountsRequestLimit} entries. An empty list
     * is valid and returns an empty result.
     */
    accounts: IWorkspaceAccountRef[];
    /**
     * Filters narrowing the rows within the selected accounts.
     */
    filters?: IGetWorkspaceTransactionsFilters;
    /**
     * Page to read.
     */
    pagination?: IWorkspaceQueryPagination<WorkspaceTransactionsSort>;
}

export interface IGetWorkspaceTransactionsParams
    extends IRequestBodyParams<IGetWorkspaceTransactionsBody> {}

export interface IWorkspaceProposalListFilters {
    /**
     * Keeps only the accounts on this network for the request.
     */
    network?: Network;
    /**
     * Keeps only the proposals of this plugin. Requires `network`, since the same address is a different plugin on
     * another chain.
     */
    pluginAddress?: string;
    /**
     * Keeps only the proposals created by this address.
     */
    creatorAddress?: string;
    /**
     * Filters proposals for their executed status when set.
     */
    isExecuted?: boolean;
    /**
     * Returns only sub-proposals when set to true.
     * @default false
     */
    isSubProposal?: boolean;
}

export interface IGetWorkspaceProposalListBody {
    /**
     * Accounts to aggregate. Only DAO accounts are sent: Safe proposals are not implemented yet (see "Safe support by
     * route" in `docs/projectDocs/createWorkspace.md`).
     */
    accounts: IWorkspaceAccountRef[];
    /**
     * Filters narrowing the rows inside the selected accounts. They can never add accounts.
     */
    filters?: IWorkspaceProposalListFilters;
    /**
     * Page to read. Rows are always sorted by `blockTimestamp`.
     */
    pagination?: IWorkspaceQueryPagination;
}

export interface IGetWorkspaceProposalListParams
    extends IRequestBodyParams<IGetWorkspaceProposalListBody> {}

export interface IWorkspaceMemberListFilters {
    /**
     * Keeps only the accounts on this network for the request.
     */
    network?: Network;
    /**
     * Keeps only this member.
     */
    memberAddress?: string;
    /**
     * Keeps only the memberships of this governance plugin or Safe. Requires `network`, since the same address is a
     * different governance on another chain.
     */
    governanceAddress?: string;
    /**
     * Keeps only the memberships with this role.
     */
    role?: WorkspaceMembershipRole;
}

export type WorkspaceMemberListSort = 'address';

export interface IGetWorkspaceMemberListBody {
    /**
     * Accounts to aggregate the members of, DAOs and Safes alike. Max {@link workspaceAccountsRequestLimit}.
     */
    accounts: IWorkspaceAccountRef[];
    /**
     * Filters narrowing the rows inside the selected accounts. They can never add accounts.
     */
    filters?: IWorkspaceMemberListFilters;
    /**
     * Page to read. Rows are sorted by network and address.
     */
    pagination?: IWorkspaceQueryPagination<WorkspaceMemberListSort>;
}

export interface IGetWorkspaceMemberListParams
    extends IRequestBodyParams<IGetWorkspaceMemberListBody> {}

export interface IGetWorkspaceTodoBody {
    /**
     * Accounts to read the to-do list across, DAOs and Safes alike. Max {@link workspaceAccountsRequestLimit}.
     */
    accounts: IWorkspaceAccountRef[];
    /**
     * Wallet the list is computed for: the proposals it can vote on and the Safe transactions it can sign.
     */
    memberAddress: string;
    /**
     * Keeps only the accounts on this network for the request.
     */
    filters?: {
        network?: Network;
    };
}

export interface IGetWorkspaceTodoParams
    extends IRequestBodyParams<IGetWorkspaceTodoBody> {}
