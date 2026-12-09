import type { Metadata } from 'next';
import { applicationMetadataUtils } from '@/modules/application/utils/applicationMetadataUtils';
import { governanceMetadataUtils } from '@/modules/governance/utils/governanceMetadataUtils';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { featureFlags } from '@/shared/featureFlags';
import type {
    IWorkspaceAccountPageParams,
    IWorkspaceAccountProposalPageParams,
} from '@/shared/types';
import { metadataUtils } from '@/shared/utils/metadataUtils';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { WorkspaceAccountState } from '../../constants/workspaceAccountState';
import { workspaceAccountInfoUtils } from '../workspaceAccountInfoUtils';
import type { WorkspaceSection } from '../workspaceUrlUtils';
import { workspaceUtils } from '../workspaceUtils';

export interface IGenerateWorkspaceProposalMetadataParams {
    /**
     * Path parameters of the workspace proposal details page.
     */
    params: Promise<IWorkspaceAccountProposalPageParams>;
}

export interface IGenerateWorkspaceAccountMetadataParams {
    /**
     * Path parameters of an account page.
     */
    params: Promise<IWorkspaceAccountPageParams>;
}

/**
 * Pages of a workspace with a card of their own: the sections served at the root and the settings of a workspace.
 */
export type WorkspaceMetadataPage = WorkspaceSection | 'settings';

class WorkspaceMetadataUtils {
    private pageNames: Record<WorkspaceMetadataPage, string> = {
        overview: 'Overview',
        todos: 'To do',
        proposals: 'Proposals',
        members: 'Members',
        assets: 'Assets',
        transactions: 'Transactions',
        settings: 'Settings',
    };

    /**
     * Metadata of a page of the workspace, `/{section}` or `/workspace/{workspaceId}/settings`. The workspace lives in
     * the browser's local storage, so the card names the page and the product, never the workspace.
     * @param page - Page of the workspace.
     * @returns The metadata of the page, or nothing while the feature is disabled.
     */
    generatePageMetadata = async (
        page: WorkspaceMetadataPage,
    ): Promise<Metadata> => {
        // Gated like the proposal card: a disabled feature 404s the page, whose document must not carry its card.
        if (!(await featureFlags.isEnabled('workspaces'))) {
            return {};
        }

        return metadataUtils.buildMetadata({
            title: `Aragon | ${this.pageNames[page]}`,
            description: metadataUtils.workspaceDescription,
        });
    };

    /**
     * Metadata of every page of one account, `/account/{network}/{address}/...`, wizards included. A DAO keeps the DAO
     * card of its `/dao/...` pages. A Safe gets a card about Aragon: the server cannot tell whether the Safe is in
     * anyone's workspace, and does not know its name, so the card names the Safe by its address and network and claims
     * nothing about who uses it.
     * @param params - Path parameters of the account page.
     * @returns The metadata of the account, or nothing while the feature is disabled.
     */
    generateAccountMetadata = async ({
        params,
    }: IGenerateWorkspaceAccountMetadataParams): Promise<Metadata> => {
        if (!(await featureFlags.isEnabled('workspaces'))) {
            return {};
        }

        const { network, address } = await params;
        const accountId = workspaceAccountInfoUtils.getAccountId({
            network,
            address,
        });
        // Never throws, and shares the server request's lookup with the page.
        const { accountInfo, accountState } =
            await workspaceAccountInfoUtils.resolveAccount(accountId);

        if (accountState === WorkspaceAccountState.NOT_FOUND) {
            return metadataUtils.buildMetadata({
                title: 'Account not found',
                description: 'The requested account could not be found.',
            });
        }

        switch (workspaceUtils.getAccountType(accountInfo)) {
            case WorkspaceAccountType.DAO:
                return applicationMetadataUtils.generateDaoMetadata({
                    params: Promise.resolve({ network, addressOrEns: address }),
                });
            case WorkspaceAccountType.SAFE:
                return metadataUtils.buildMetadata({
                    title: `Aragon | Safe ${this.shortenAddress(address)} on ${networkDefinitions[network].name}`,
                    description:
                        "View this Safe's balances, transactions and pending signatures in Aragon, alongside your team's other accounts.",
                });
            default:
                // The lookup could not place the account right now: the card of the product rather than a wrong
                // "not found".
                return metadataUtils.buildMetadata({
                    title: 'Powered by Aragon',
                    description: metadataUtils.workspaceDescription,
                });
        }
    };

    /**
     * Short form of an address, the kit's `0x1234…abcd`. Built here because metadata runs in a Server Component, where
     * the `@aragon/gov-ui-kit` alias is a 'use client' shim and `addressUtils` cannot be called.
     */
    private shortenAddress = (address: string): string =>
        `${address.slice(0, 6)}…${address.slice(-4)}`;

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
