import { addressUtils, ensUtils } from '@aragon/gov-ui-kit';
// biome-ignore lint/style/noRestrictedImports: parseAccountId also runs on server pages, where the gov-ui-kit client shim breaks; called with { strict: false } below.
import { getAddress, isAddress } from 'viem';
import { normalize } from 'viem/ens';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import type { Network } from '@/shared/api/daoService';
import { daoUtils } from '@/shared/utils/daoUtils';
import { networkUtils } from '@/shared/utils/networkUtils';
import {
    type IWorkspaceAccountInfo,
    WorkspaceAccountInfoStatus,
    WorkspaceAccountInfoType,
} from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
    WorkspaceRegistryScope,
} from '../../api/workspaceService';
import { WorkspaceAccountState } from '../../constants/workspaceAccountState';
import workspaceDemoFixture from '../../fixtures/workspaceDemo.fixture.json';

/**
 * A network and address pair, i.e. what identifies a workspace account or target.
 */
export interface IWorkspaceNetworkAddress {
    /**
     * Network the address lives on.
     */
    network: Network;
    /**
     * Address of the account or target.
     */
    address: string;
}

/**
 * Sections and account pages, one per route folder under `/account/{network}/{address}` (pages in `(workspace)`,
 * wizards under `create` in `(wizard)`): the sections redirect to the root, `/{section}?scope`, the rest are the pages
 * of the account. Any other segment 404s; so does `create` alone, a parent of wizards.
 */
export const workspaceAccountSections = [
    'overview',
    'todos',
    'proposals',
    'members',
    'assets',
    'transactions',
    'permissions',
    'settings',
    'create',
] as const;

export type WorkspaceAccountSection = (typeof workspaceAccountSections)[number];

interface IWorkspaceSectionScopes {
    /**
     * Account types whose account scope has the section.
     */
    accountTypes: readonly WorkspaceAccountType[];
    /**
     * Whether the aggregated scope, every account of the workspace, has the section.
     */
    isAllAccounts: boolean;
    /**
     * Account types of each route under the section, keyed by its static segment (`execute`, or `proposal` under
     * `[pluginAddress]`). A route left out gets the section's types.
     */
    subsections?: Readonly<Record<string, readonly WorkspaceAccountType[]>>;
}

/**
 * Sections and account pages served for some scopes alone, with the scopes that have them. A section left out is
 * served for every scope. Read through `workspaceUtils.isSectionServed`.
 *
 * This is the single declaration of which account types have which section: the navigation hides links from it, the
 * account selector sends an option to its overview from it, a section page redirects to the overview from it
 * (`workspaceAccountInfoUtils.resolveSectionScope`), and `WorkspaceSectionGuard` 404s an account page from it.
 *
 * - proposals — the aggregated scope and a DAO account: a Safe has no proposals, and will not.
 * - permissions — a DAO account alone.
 * - settings — a DAO or a Safe account, not the aggregated scope.
 * - create — a DAO or a Safe account, not the aggregated scope; each wizard under it names its type.
 */
const workspaceSectionScopes = {
    proposals: {
        accountTypes: [WorkspaceAccountType.DAO],
        isAllAccounts: true,
    },
    permissions: {
        accountTypes: [WorkspaceAccountType.DAO],
        isAllAccounts: false,
    },
    settings: {
        accountTypes: [WorkspaceAccountType.DAO, WorkspaceAccountType.SAFE],
        isAllAccounts: false,
    },
    create: {
        accountTypes: [WorkspaceAccountType.DAO, WorkspaceAccountType.SAFE],
        isAllAccounts: false,
        subsections: {
            execute: [WorkspaceAccountType.DAO],
            proposal: [WorkspaceAccountType.DAO],
            transaction: [WorkspaceAccountType.SAFE],
        },
    },
} satisfies Readonly<
    Partial<Record<WorkspaceAccountSection, IWorkspaceSectionScopes>>
>;

/**
 * `workspaceSectionScopes` indexable by any section; the declaration keeps its literal keys for the subsection type.
 */
const sectionScopes: Readonly<
    Partial<Record<WorkspaceAccountSection, IWorkspaceSectionScopes>>
> = workspaceSectionScopes;

type WorkspaceSectionScopesDeclaration = typeof workspaceSectionScopes;

/**
 * Every subsection `workspaceSectionScopes` declares. A literal union, so a typo fails type-check rather than falling
 * back to the section's types.
 */
export type WorkspaceAccountSubsection = {
    [Section in keyof WorkspaceSectionScopesDeclaration]: WorkspaceSectionScopesDeclaration[Section] extends {
        subsections: infer Subsections;
    }
        ? keyof Subsections & string
        : never;
}[keyof WorkspaceSectionScopesDeclaration];

export interface IWorkspaceSectionScope {
    /**
     * Whether the scope is the aggregated one, every account of the workspace.
     */
    isAllAccounts: boolean;
    /**
     * Type of the account in scope, undefined for the aggregated scope or while the account type is not known yet.
     */
    accountType?: WorkspaceAccountType;
    /**
     * Route under the section to check instead of the section itself, e.g. `execute` for `create/execute`.
     */
    subsection?: WorkspaceAccountSubsection;
}

class WorkspaceUtils {
    /**
     * Builds the ID of a workspace account, matching the backend `daoId` format for DAO accounts. The address is
     * checksummed so that the same account always resolves to the same ID.
     * @param params - Network and address of the account.
     * @returns The account ID in the `{network}-{address}` format.
     */
    buildAccountId = (params: IWorkspaceNetworkAddress): string => {
        const { network, address } = params;

        return `${network}-${getAddress(address)}`;
    };

    /**
     * Parses an account ID, e.g. the `scope` of a URL or the account of an account route. Checks the shape only,
     * `{network}-{address}` with a known network and an address in any casing: whether the account exists is for the
     * lookup to tell.
     * @param accountId - ID of the account, `{network}-{address}`.
     * @returns The network and address it names, or undefined when it names none.
     */
    parseAccountId = (
        accountId: string,
    ): IWorkspaceNetworkAddress | undefined => {
        const { network, address } = daoUtils.parseDaoId(accountId);
        const isValid =
            networkUtils.isValidNetwork(network) &&
            isAddress(address, { strict: false });

        return isValid ? { network, address } : undefined;
    };

    /**
     * Finds the account of the given list that an account ID names, e.g. the `scope` of a URL.
     *
     * Matches on network and address rather than on the ID string, because a stored ID is checksummed
     * (`buildAccountId`) while a URL may carry any casing, so a lowercase account on a shared link must resolve to the
     * same account here.
     *
     * Returns undefined for an ID that names no account and for an account the list does not hold.
     * @param accounts - Accounts of the workspace.
     * @param accountId - ID of the account, `{network}-{address}`.
     * @returns The matching account, or undefined when the list holds none.
     */
    findAccountById = (
        accounts: IWorkspaceAccount[],
        accountId: string,
    ): IWorkspaceAccount | undefined => {
        const networkAddress = this.parseAccountId(accountId);

        if (networkAddress == null) {
            return undefined;
        }

        return accounts.find((account) =>
            this.isSameNetworkAddress(account, networkAddress),
        );
    };

    /**
     * Normalizes an ENS name (e.g. `Vitalik.ETH` to `vitalik.eth`).
     * @returns The normalized name, or undefined when the value is not an ENS name.
     */
    normalizeEnsName = (value: string): string | undefined => {
        try {
            const name = normalize(value.trim());

            return ensUtils.isEnsName(name) ? name : undefined;
        } catch {
            return undefined;
        }
    };

    /**
     * Prefixes `https://` to a URL typed without a protocol (e.g. `aragon.org`), which the resources input accepts
     * but the workspace import validation rejects.
     * @returns The URL with a protocol, unchanged when it already has one.
     */
    ensureUrlProtocol = (url: string): string =>
        /^https?:\/\//i.test(url) ? url : `https://${url}`;

    /**
     * Whether a section is served for a scope (`workspaceSectionScopes`). The navigation hides the link to a section
     * that is not, and the account selector sends an option that does not have the current section to its overview
     * instead. An account scope whose type is not known yet has none of the sections restricted by type, so their
     * links only appear once the workspace read tells it. A declared `subsection` replaces the section's types.
     * @param section - Section of an account-scoped workspace URL, e.g. `settings`.
     * @param scope - The scope: aggregated, or an account of a given type, optionally for a subsection.
     * @returns True when the section is served for the scope.
     */
    isSectionServed = (
        section: WorkspaceAccountSection,
        scope: IWorkspaceSectionScope,
    ): boolean => {
        const { isAllAccounts, accountType, subsection } = scope;
        const scopes = sectionScopes[section];

        if (scopes == null) {
            return true;
        }

        if (isAllAccounts) {
            return scopes.isAllAccounts;
        }

        const accountTypes =
            (subsection != null
                ? scopes.subsections?.[subsection]
                : undefined) ?? scopes.accountTypes;

        return accountType != null && accountTypes.includes(accountType);
    };

    /**
     * Subsections a section declares in `workspaceSectionScopes`, empty when it declares none.
     * @param section - Section of an account-scoped workspace URL.
     * @returns The declared subsections.
     */
    getSubsections = (
        section: WorkspaceAccountSection,
    ): WorkspaceAccountSubsection[] =>
        Object.keys(
            sectionScopes[section]?.subsections ?? {},
        ) as WorkspaceAccountSubsection[];

    /**
     * Returns the registry a workspace lives in. Demo IDs are never handed out to other workspaces, so the ID alone
     * decides it.
     * @param workspaceId - ID of the workspace, undefined outside a workspace route.
     * @returns The demo registry for a demo workspace, the persistent one otherwise.
     */
    getRegistryScope = (workspaceId?: string): WorkspaceRegistryScope =>
        workspaceId != null && Object.hasOwn(workspaceDemoFixture, workspaceId)
            ? WorkspaceRegistryScope.DEMO
            : WorkspaceRegistryScope.PERSISTENT;

    /**
     * Checks if two entries point to the same address on the same network.
     * @param addressA - First entry to compare.
     * @param addressB - Second entry to compare.
     * @returns True when both the network and the address match.
     */
    isSameNetworkAddress = (
        addressA: IWorkspaceNetworkAddress,
        addressB: IWorkspaceNetworkAddress,
    ): boolean =>
        addressA.network === addressB.network &&
        addressUtils.isAddressEqual(addressA.address, addressB.address);

    /**
     * Validates the entry at the given index, rejecting invalid addresses and addresses already used on the same
     * network by a previous entry of the list.
     *
     * The list is read from the live form state by the field validator, so it may be missing or shorter than
     * expected while rows are being added, removed or re-mounted. Those states are treated as an invalid address
     * rather than throwing.
     * @param networkAddresses - Complete list of entries the validated one belongs to, if already set.
     * @param index - Index of the entry being validated.
     * @returns True when valid, otherwise the translation key of the validation error.
     */
    validateNetworkAddress = (
        networkAddresses: IWorkspaceNetworkAddress[] | undefined,
        index: number,
    ): true | string => {
        const errorNamespace = 'app.workspace.createWorkspaceForm.error';

        if (networkAddresses == null) {
            return `${errorNamespace}.invalidAddress`;
        }

        const entry = networkAddresses[index];

        if (entry == null || !addressUtils.isAddress(entry.address)) {
            return `${errorNamespace}.invalidAddress`;
        }

        const isDuplicate = networkAddresses
            .slice(0, index)
            .some(
                (current) =>
                    current != null &&
                    this.isSameNetworkAddress(current, entry),
            );

        return isDuplicate ? `${errorNamespace}.duplicateAddress` : true;
    };

    /**
     * Validates the account resolved by the workspace accounts API, rejecting addresses that are neither an indexed
     * DAO nor a readable Safe.
     * @param accountInfo - Account as resolved by the API, undefined while the lookup is still pending.
     * @returns True when the account can be added to a workspace, otherwise the translation key of the error.
     */
    validateAccountInfo = (
        accountInfo: IWorkspaceAccountInfo | undefined,
    ): true | string => {
        const errorNamespace = 'app.workspace.createWorkspaceForm.error';

        // The lookup has not resolved yet, the field is revalidated once it does.
        if (accountInfo == null) {
            return true;
        }

        if (accountInfo.status === WorkspaceAccountInfoStatus.UNSUPPORTED) {
            return `${errorNamespace}.unsupportedAccount`;
        }

        // Transient source failure: the address may well be a Safe, we just cannot tell right now. Blocking the
        // form would be wrong, but so would storing an account whose type is unknown, so the user retries.
        if (accountInfo.status === WorkspaceAccountInfoStatus.UNAVAILABLE) {
            return `${errorNamespace}.unverifiedAccount`;
        }

        return true;
    };

    /**
     * Maps the type resolved by the workspace accounts API to the account type stored on the workspace.
     * @param accountInfo - Account as resolved by the API.
     * @returns The stored account type, or undefined when the API could not tell what the address is.
     */
    getAccountType = (
        accountInfo: IWorkspaceAccountInfo | undefined,
    ): WorkspaceAccountType | undefined => {
        if (accountInfo?.status !== WorkspaceAccountInfoStatus.AVAILABLE) {
            return undefined;
        }

        // A full record, so an account type the API adds is a type error here until it is mapped.
        const typeMap: Record<
            WorkspaceAccountInfoType,
            WorkspaceAccountType | undefined
        > = {
            [WorkspaceAccountInfoType.DAO]: WorkspaceAccountType.DAO,
            [WorkspaceAccountInfoType.SAFE]: WorkspaceAccountType.SAFE,
            [WorkspaceAccountInfoType.UNKNOWN]: undefined,
        };

        return typeMap[accountInfo.type];
    };

    /**
     * Reads the outcome of a single-account lookup of the workspace accounts API as one state, so that every reader
     * of such a lookup — `workspaceAccountInfoUtils.resolveAccount` on the server, `useWorkspaceAccountOptions` on the
     * client — agrees on what the address is. The DAO and Safe states follow `getAccountType`.
     *
     * The endpoint answers an address that is neither an indexed DAO nor a Safe with a 404 for the whole request
     * rather than with an `unsupported` entry (see Known gaps in `docs/projectDocs/createWorkspace.md`). With a
     * single account in the request that 404 can only be about it, so it reads as not found too. Any other failure
     * of the lookup is transient as far as the reader can tell, so it reads as unavailable and gets a retry.
     *
     * An earlier result that places the account wins over any later failure, a 404 included: React Query keeps the
     * last data next to the error of a failed refetch, and a DAO or a Safe does not stop being one.
     * @param accountInfo - The only entry of the lookup, undefined while it is pending or when it failed.
     * @param error - Error the lookup failed with, if any.
     * @returns The state of the account, or undefined while the lookup is pending or when it placed nothing.
     */
    resolveAccountState = (
        accountInfo?: IWorkspaceAccountInfo,
        error?: unknown,
    ): WorkspaceAccountState | undefined => {
        const stateMap: Record<WorkspaceAccountType, WorkspaceAccountState> = {
            [WorkspaceAccountType.DAO]: WorkspaceAccountState.DAO,
            [WorkspaceAccountType.SAFE]: WorkspaceAccountState.SAFE,
        };
        const accountType = this.getAccountType(accountInfo);

        if (accountType != null) {
            return stateMap[accountType];
        }

        if (
            AragonBackendServiceError.isNotFoundError(error) ||
            accountInfo?.status === WorkspaceAccountInfoStatus.UNSUPPORTED
        ) {
            return WorkspaceAccountState.NOT_FOUND;
        }

        if (accountInfo?.status === WorkspaceAccountInfoStatus.UNAVAILABLE) {
            return WorkspaceAccountState.UNAVAILABLE;
        }

        return error != null ? WorkspaceAccountState.UNAVAILABLE : undefined;
    };

    /**
     * Returns the name of an account, or undefined when it has none.
     *
     * The metadata is what the workspace owner called this account, so it wins over the indexed DAO name.
     * @param account - Account as stored on the registry.
     * @param accountInfo - Account as resolved by the accounts API, undefined while the lookup is pending.
     * @returns The name of the account, or undefined when neither source has one.
     */
    getAccountName = (
        account: IWorkspaceAccount,
        accountInfo?: IWorkspaceAccountInfo,
    ): string | undefined =>
        account.metadata?.name ?? accountInfo?.name ?? undefined;

    /**
     * Returns how an account should be labelled, falling back to its truncated address when it has no name.
     * @param account - Account as stored on the registry.
     * @param accountInfo - Account as resolved by the accounts API, undefined while the lookup is pending.
     * @returns The label of the account.
     */
    getAccountLabel = (
        account: IWorkspaceAccount,
        accountInfo?: IWorkspaceAccountInfo,
    ): string =>
        this.getAccountName(account, accountInfo) ??
        addressUtils.truncateAddress(account.address);

    /**
     * Finds the account resolved by the API for the given network and address. The API removes duplicates and
     * checksums addresses, therefore the response cannot be matched by index.
     * @param accountInfos - Accounts as resolved by the API.
     * @param networkAddress - Network and address to look up.
     * @returns The matching account, or undefined when the API returned none for it.
     */
    findAccountInfo = (
        accountInfos: IWorkspaceAccountInfo[] | undefined,
        networkAddress: IWorkspaceNetworkAddress,
    ): IWorkspaceAccountInfo | undefined =>
        accountInfos?.find((accountInfo) =>
            this.isSameNetworkAddress(accountInfo, networkAddress),
        );
}

export const workspaceUtils = new WorkspaceUtils();
