import type { Metadata } from 'next';
import { applicationMetadataUtils } from '@/modules/application/utils/applicationMetadataUtils';
import { governanceMetadataUtils } from '@/modules/governance/utils/governanceMetadataUtils';
import { featureFlags } from '@/shared/featureFlags';
import type {
    IPageSearchParams,
    IWorkspaceAccountPageParams,
    IWorkspaceAccountProposalPageParams,
} from '@/shared/types';
import { metadataUtils } from '@/shared/utils/metadataUtils';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { WorkspaceAccountState } from '../../constants/workspaceAccountState';
import { workspaceAccountInfoUtils } from '../workspaceAccountInfoUtils';
import { type WorkspaceSection, workspaceUrlUtils } from '../workspaceUrlUtils';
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

export interface IGenerateWorkspacePageMetadataParams {
    /**
     * Search parameters of the page, whose `scope` names the account the selector is set to.
     */
    searchParams?: Promise<IPageSearchParams>;
}

/**
 * Pages with a card of their own: the sections, the account and workspace pages, and the account wizards.
 */
export type WorkspaceMetadataPage =
    | WorkspaceSection
    | 'settings'
    | 'permissions'
    | 'createTransaction'
    | 'executeTransaction'
    | 'createProposal'
    | 'createPolicy'
    | 'createProcess';

class WorkspaceMetadataUtils {
    private pageNames: Record<WorkspaceMetadataPage, string> = {
        overview: 'Overview',
        todos: 'To do',
        proposals: 'Proposals',
        members: 'Members',
        assets: 'Assets',
        transactions: 'Transactions',
        settings: 'Settings',
        permissions: 'Permissions',
        createTransaction: 'Create transaction',
        executeTransaction: 'Execute transaction',
        createProposal: 'Create proposal',
        createPolicy: 'Create policy',
        createProcess: 'Create process',
    };

    /**
     * `generateMetadata` of a section, `/{section}`. Scoped to a DAO, the card is the DAO's, titled
     * `{DAO name} | {page}`. Otherwise, for "All accounts" and for a Safe alike, it is `Aragon | {page}`: a Safe's name
     * lives in the browser's address book, and the card says nothing of the account.
     * @param page - Page of the workspace.
     * @returns The `generateMetadata` of the page.
     */
    createPageMetadata =
        (page: WorkspaceMetadataPage) =>
        async ({
            searchParams,
        }: IGenerateWorkspacePageMetadataParams = {}): Promise<Metadata> => {
            // Gated like the proposal card: a disabled feature 404s the page, whose document must not carry its card.
            if (!(await featureFlags.isEnabled('workspaces'))) {
                return {};
            }

            const { scope } = workspaceUrlUtils.getUrlParams(
                (await searchParams) ?? {},
            );
            const account = workspaceUrlUtils.parseScope(scope);

            if (account == null) {
                return this.buildWorkspaceMetadata(page);
            }

            // Next resolves `og:url` against the path alone, dropping `?scope=`, and scrapers that take it as the
            // canonical URL (Facebook, LinkedIn) would show the unscoped card. Without it they keep the shared URL.
            const metadata = await this.buildAccountMetadata(account, page);

            return {
                ...metadata,
                openGraph: { ...metadata.openGraph, url: undefined },
            };
        };

    /**
     * `generateMetadata` of a page of one account, `/account/{network}/{address}/...`, and of its wizards: the DAO
     * card titled `{DAO name} | {page}` for a DAO, `Aragon | {page}` for a Safe.
     * @param page - Page of the account.
     * @returns The `generateMetadata` of the page.
     */
    createAccountMetadata =
        (page: WorkspaceMetadataPage) =>
        async ({
            params,
        }: IGenerateWorkspaceAccountMetadataParams): Promise<Metadata> => {
            if (!(await featureFlags.isEnabled('workspaces'))) {
                return {};
            }

            const { network, address } = await params;

            return this.buildAccountMetadata({ network, address }, page);
        };

    private buildWorkspaceMetadata = (page: WorkspaceMetadataPage): Metadata =>
        metadataUtils.buildMetadata({
            title: `Aragon | ${this.pageNames[page]}`,
            description: metadataUtils.workspaceDescription,
        });

    private buildAccountMetadata = async (
        account: IWorkspaceAccountPageParams,
        page: WorkspaceMetadataPage,
    ): Promise<Metadata> => {
        const { network, address } = account;
        // Never throws, and shares the server request's lookup with the page.
        const { accountInfo, accountState } =
            await workspaceAccountInfoUtils.resolveAccount(
                workspaceAccountInfoUtils.getAccountId({ network, address }),
            );

        if (accountState === WorkspaceAccountState.NOT_FOUND) {
            return metadataUtils.buildMetadata({
                title: 'Account not found',
                description: 'The requested account could not be found.',
            });
        }

        // A Safe, or an account the lookup cannot place right now, gets the card of the page alone.
        if (
            workspaceUtils.getAccountType(accountInfo) !==
            WorkspaceAccountType.DAO
        ) {
            return this.buildWorkspaceMetadata(page);
        }

        return applicationMetadataUtils.generateDaoMetadata({
            params: Promise.resolve({ network, addressOrEns: address }),
            pageName: this.pageNames[page],
        });
    };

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
