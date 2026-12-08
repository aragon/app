import type { Network } from '../daoService';
import type { IRequestUrlBodyParams, IRequestUrlParams } from '../httpService';
import type {
    ISafeInfo,
    ISafeMeta,
    ISafeMultisigTransaction,
    ISafeNextNonce,
    ISafePaginatedResponse,
    ISafeTransactionData,
} from './domain';

export interface ISafeUrlParams {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe. Normalised to its checksummed form at the service boundary.
     */
    address: string;
}

export interface ISafeTransactionUrlParams extends ISafeUrlParams {
    /**
     * Safe transaction hash. Normalised to lowercase at the service boundary.
     */
    safeTxHash: string;
}

export interface IGetSafeInfoParams extends IRequestUrlParams<ISafeUrlParams> {}

export interface IGetSafePendingTransactionsQueryParams {
    /**
     * Maximum number of transactions to return.
     */
    limit?: number;
    /**
     * Number of transactions to skip.
     */
    offset?: number;
}

export interface IGetSafePendingTransactionsParams
    extends IRequestUrlParams<ISafeUrlParams> {
    queryParams?: IGetSafePendingTransactionsQueryParams;
}

export interface IGetSafePendingTransactionQueryParams {
    /**
     * Number of queued transactions read per request while looking for the transaction.
     */
    limit?: number;
}

export interface IGetSafePendingTransactionParams
    extends IRequestUrlParams<ISafeTransactionUrlParams> {
    queryParams?: IGetSafePendingTransactionQueryParams;
}

export interface IGetSafeNextNonceParams
    extends IRequestUrlParams<ISafeUrlParams> {}

export interface IGetSafeTransactionHistoryQueryParams {
    /**
     * Maximum number of transactions to return.
     */
    limit?: number;
    /**
     * Number of transactions to skip.
     */
    offset?: number;
}

export interface IGetSafeTransactionHistoryParams
    extends IRequestUrlParams<ISafeUrlParams> {
    queryParams?: IGetSafeTransactionHistoryQueryParams;
}

export interface IGetSafeTransactionActionsParams
    extends IRequestUrlParams<ISafeTransactionUrlParams> {}

/** Names the transaction the backend reads from the Safe transaction service and stores. */
export interface ISyncSafeTransactionParams
    extends IRequestUrlParams<ISafeTransactionUrlParams> {}

export interface IGetSafeBalancesParams
    extends IRequestUrlParams<ISafeUrlParams> {}

export interface ISafeInfoResponse extends ISafeInfo {
    meta: ISafeMeta;
}

export interface ISafeNextNonceResponse extends ISafeNextNonce {
    meta: ISafeMeta;
}

export interface ISafeQueueResponse
    extends ISafePaginatedResponse<ISafeMultisigTransaction> {
    meta: ISafeMeta;
}

export interface IProposeSafeTransactionBody {
    safeTransactionData: ISafeTransactionData;
    safeTxHash: string;
    senderAddress: string;
    senderSignature: string;
    origin: string;
}

export interface IProposeSafeTransactionParams
    extends IRequestUrlBodyParams<
        ISafeUrlParams,
        IProposeSafeTransactionBody
    > {}

export interface IConfirmSafeTransactionUrlParams {
    network: Network;
    safeTxHash: string;
}

export interface IConfirmSafeTransactionBody {
    signature: string;
}

export interface IConfirmSafeTransactionParams
    extends IRequestUrlBodyParams<
        IConfirmSafeTransactionUrlParams,
        IConfirmSafeTransactionBody
    > {}

export interface IGetSafesByOwnerParams
    extends IRequestUrlParams<ISafeUrlParams> {}
