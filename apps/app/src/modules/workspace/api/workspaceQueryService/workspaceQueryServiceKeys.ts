import { apiVersionUtils } from '@/shared/utils/apiVersionUtils';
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
} from './workspaceQueryService.api';

export enum WorkspaceQueryServiceKey {
    ACCOUNTS = 'WORKSPACE_ACCOUNTS',
    ACCOUNT_SUGGESTIONS = 'WORKSPACE_ACCOUNT_SUGGESTIONS',
    ACCOUNT_VALUATIONS = 'WORKSPACE_ACCOUNT_VALUATIONS',
    TRANSACTIONS = 'WORKSPACE_TRANSACTIONS',
    ASSET_LIST = 'WORKSPACE_ASSET_LIST',
    PROPOSAL_LIST = 'WORKSPACE_PROPOSAL_LIST',
    MEMBER_LIST = 'WORKSPACE_MEMBER_LIST',
    TODO = 'WORKSPACE_TODO',
    TRACK_ACCOUNTS = 'WORKSPACE_TRACK_ACCOUNTS',
}

export const workspaceQueryServiceKeys = {
    accountSuggestions: (params: IGetWorkspaceAccountSuggestionsParams) => [
        WorkspaceQueryServiceKey.ACCOUNT_SUGGESTIONS,
        apiVersionUtils.getApiVersion(),
        params,
    ],
    accountValuations: (params: IGetWorkspaceAccountValuationsParams) => [
        WorkspaceQueryServiceKey.ACCOUNT_VALUATIONS,
        apiVersionUtils.getApiVersion(),
        params,
    ],
    accounts: (params: IGetWorkspaceAccountsParams) => [
        WorkspaceQueryServiceKey.ACCOUNTS,
        apiVersionUtils.getApiVersion(),
        params,
    ],
    assetList: (params: IGetWorkspaceAssetListParams) => [
        WorkspaceQueryServiceKey.ASSET_LIST,
        apiVersionUtils.getApiVersion(),
        params,
    ],
    transactions: (params: IGetWorkspaceTransactionsParams) => [
        WorkspaceQueryServiceKey.TRANSACTIONS,
        apiVersionUtils.getApiVersion(),
        params,
    ],
    proposalList: (params: IGetWorkspaceProposalListParams) => [
        WorkspaceQueryServiceKey.PROPOSAL_LIST,
        apiVersionUtils.getApiVersion(),
        params,
    ],
    memberList: (params: IGetWorkspaceMemberListParams) => [
        WorkspaceQueryServiceKey.MEMBER_LIST,
        apiVersionUtils.getApiVersion(),
        params,
    ],
    todo: (params: IGetWorkspaceTodoParams) => [
        WorkspaceQueryServiceKey.TODO,
        apiVersionUtils.getApiVersion(),
        params,
    ],
    trackAccounts: (params: ITrackWorkspaceAccountsParams) => [
        WorkspaceQueryServiceKey.TRACK_ACCOUNTS,
        apiVersionUtils.getApiVersion(),
        params,
    ],
};
