import type { Network } from '@/shared/api/daoService';
import type { WorkspaceAccountType } from './enum';

/**
 * An account of a workspace. Its name and details are an alias of its address on its network.
 */
export interface IWorkspaceAccount {
    /**
     * Identifier of the account (format: {network}-{address}). Matches the DAO ID for DAO accounts, so it can be
     * passed straight to the backend as the `daoId` query parameter.
     */
    id: string;
    /**
     * Type of the account, used to resolve which APIs to query for it.
     */
    type: WorkspaceAccountType;
    /**
     * Address of the account.
     */
    address: string;
    /**
     * Network the account lives on.
     */
    network: Network;
    /**
     * IPFS URI of the metadata pinned when the account was created from the app, for an account type that stores no
     * metadata of its own (a Safe).
     */
    metadataUri?: string;
}
