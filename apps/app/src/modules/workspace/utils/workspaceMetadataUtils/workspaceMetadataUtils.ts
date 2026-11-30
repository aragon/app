import type { Metadata } from 'next';
import { governanceMetadataUtils } from '@/modules/governance/utils/governanceMetadataUtils';
import { featureFlags } from '@/shared/featureFlags';
import type { IWorkspaceAccountProposalPageParams } from '@/shared/types';

export interface IGenerateWorkspaceProposalMetadataParams {
    /**
     * Path parameters of the workspace proposal details page.
     */
    params: Promise<IWorkspaceAccountProposalPageParams>;
}

class WorkspaceMetadataUtils {
    /**
     * Metadata of one proposal of one account, `/account/{network}/{address}/proposals/{proposalSlug}`.
     *
     * `governanceMetadataUtils.generateProposalMetadata` cannot be re-exported as it stands: it destructures
     * `{ proposalSlug, addressOrEns, network }`, and the account route names the address `address`, so it would
     * resolve `undefined` and fall into `resolveDaoId`'s `notFound()`. This adapts the shape and reuses the whole
     * function.
     *
     * The card it builds names the account rather than the workspace since a proposal lives on the account.
     * @param params - Path parameters of the workspace proposal details page.
     * @returns The metadata of the proposal, or nothing while the feature is disabled.
     */
    generateProposalMetadata = async ({
        params,
    }: IGenerateWorkspaceProposalMetadataParams): Promise<Metadata> => {
        // Gated of its own accord: Next resolves metadata independently of the page, so the page's `notFound()`
        // does not stop this from running. Without the gate, a probe of the URL would read the proposal and the
        // account information from the backend for a feature that does not exist yet, and could title the 404 document with a
        // real proposal.
        if (!(await featureFlags.isEnabled('workspaces'))) {
            return {};
        }

        const { network, address, proposalSlug } = await params;

        return governanceMetadataUtils.generateProposalMetadata({
            params: Promise.resolve({
                network,
                addressOrEns: address,
                proposalSlug,
            }),
        });
    };
}

export const workspaceMetadataUtils = new WorkspaceMetadataUtils();
