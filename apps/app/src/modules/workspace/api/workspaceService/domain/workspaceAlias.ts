import type { IResource, Network } from '@/shared/api/daoService';

/**
 * What else the workspace keeps about a named address, all optional and bounded (see `workspaceAliasUtils`).
 */
export interface IWorkspaceAliasDetails {
    /**
     * Description of the address.
     */
    description?: string;
    /**
     * Avatar of the address, an `ipfs://` URI.
     */
    avatar?: string;
    /**
     * Links of the address, http or https only.
     */
    links?: IResource[];
}

/**
 * The name and details an account brings when it is added: saved as the alias of its address on its network.
 */
export interface IWorkspaceAccountDetails extends IWorkspaceAliasDetails {
    /**
     * Name of the account.
     */
    name: string;
}

/**
 * The stored record of a name and its details: warnings are not stored, the kit derives them from the name when it
 * resolves it (`checkLabel`). The one store for what the workspace knows about an address, its accounts included.
 */
export interface IWorkspaceAlias extends IWorkspaceAliasDetails {
    /**
     * Address that is named, in checksum format.
     */
    address: string;
    /**
     * Name of the address. Untrusted text: checked every time the address book is built.
     */
    name: string;
    /**
     * Network the name is saved for, or null for all networks.
     */
    network: Network | null;
    /**
     * Time of the last change, in milliseconds since the epoch. Decides which name wins among other workspaces.
     */
    updatedAt: number;
}
