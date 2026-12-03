import type { Network } from '../api/daoService';

export interface IWorkspaceAccountPageParams {
    /**
     * Network of the account the page belongs to.
     */
    network: Network;
    /**
     * Address of the account the page belongs to, in any casing: links carry the checksummed one.
     *
     * The account is on the path, so the server resolves it without reading the workspace registry, which lives on
     * local storage and cannot be read during a server render.
     */
    address: string;
}
