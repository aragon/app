import { addressUtils, ensUtils } from '@aragon/gov-ui-kit';
import { getAddress } from 'viem';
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
 * Fallback used when the workspace name contains no slug-safe character.
 */
const fallbackWorkspaceSlug = 'workspace';

/**
 * Value standing in for an account in the account segment of a workspace URL when the page aggregates every
 * account of the workspace, `/workspace/{workspaceId}/all/{section}`.
 *
 * The account segment is always filled: either by an account ID or by this. It cannot collide with one, as an
 * account ID is always `{network}-{address}`.
 */
export const workspaceAllAccountsSegment = 'all';

/**
 * Sections of `/workspace/{workspaceId}/{accountId}/{section}`, one per route folder under either `[accountId]` (pages
 * in `(workspacePage)`, wizards outside it). Any other segment 404s; so does `create` alone, a parent of wizards.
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
 * Sections of `/workspace/{workspaceId}/{accountId}/{section}` served for some scopes alone, with the scopes that have
 * them. A section left out is served for every scope. Read through `workspaceUtils.isSectionServed`.
 *
 * This is the single declaration of which account types have which section: the navigation hides links from it, the
 * account selector sends an option to its overview from it, and `WorkspaceSectionGuard` redirects a route from it.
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
     * Finds the account of the given list that the account segment of a workspace URL names.
     *
     * Matches on network and address rather than on the ID string, because a stored ID is checksummed
     * (`buildAccountId`) while a URL may carry any casing — `LayoutWorkspaceAccount` is deliberately not strict
     * about the checksum, so a lowercase account on a shared link must resolve to the same account here.
     *
     * Returns undefined for the aggregated segment, for a segment that is not an account ID, and for an account the
     * workspace does not hold. Callers that need to tell those apart have the segment itself.
     * @param accounts - Accounts of the workspace.
     * @param accountId - Account segment of the URL, i.e. an account ID or the aggregated sentinel.
     * @returns The matching account, or undefined when the list holds none.
     */
    findAccountById = (
        accounts: IWorkspaceAccount[],
        accountId: string,
    ): IWorkspaceAccount | undefined => {
        if (
            this.resolveAccountScope(accountId) === workspaceAllAccountsSegment
        ) {
            return undefined;
        }

        const networkAddress = daoUtils.parseDaoId(accountId);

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
     * URL of a workspace.
     *
     * Takes the ID rather than the workspace itself so that callers holding only a route parameter — which is most
     * of them, the ID being the `workspaceId` segment — can build workspace URLs.
     * @param workspaceId - ID of the workspace.
     * @param path - Optional path appended to the workspace URL.
     * @returns The workspace URL.
     */
    getWorkspaceUrl = (workspaceId: string, path?: string): string => {
        const baseUrl = `/workspace/${workspaceId}`;

        return path != null ? `${baseUrl}/${path}` : baseUrl;
    };

    /**
     * URL of the admin page of a workspace.
     * @param workspaceId - ID of the workspace.
     * @returns The admin page URL.
     */
    getWorkspaceAdminUrl = (workspaceId: string): string =>
        this.getWorkspaceUrl(workspaceId, 'admin');

    /**
     * Translation key of an account count ("1 account", "3 accounts"); the count is passed as its `count` value.
     * @param count - Number of accounts.
     * @returns The translation key.
     */
    getAccountCountKey = (count: number): string =>
        count === 1
            ? 'app.workspace.workspaceAccountSelector.account'
            : 'app.workspace.workspaceAccountSelector.accounts';

    /**
     * URL of a section of a workspace, scoped to one account.
     *
     * The account sits on the path rather than on a query parameter because it decides *what* the page resolves,
     * not how it is narrowed: only the path reaches the server, and an account ID is also a DAO ID, so on the path
     * the account is resolvable without reading the workspace registry — which lives on local storage and cannot be
     * read during a server render.
     *
     * It scopes the path *before* the section, mirroring `/dao/{network}/{addressOrEns}/{section}`, so that
     * everything below one account shares a scope.
     * @param workspaceId - ID of the workspace.
     * @param accountId - ID of the account, or `workspaceAllAccountsSegment` to aggregate every account.
     * @param section - Optional section of the workspace, e.g. `proposals`.
     * @returns The account-scoped URL.
     */
    getAccountScopeUrl = (
        workspaceId: string,
        accountId: string,
        section?: string,
    ): string => {
        const accountPath =
            section != null ? `${accountId}/${section}` : accountId;

        return this.getWorkspaceUrl(workspaceId, accountPath);
    };

    /**
     * Account segment to build a URL with: the given one when it names an account scope — the aggregated sentinel or
     * a `{network}-{address}` account ID — and the aggregated sentinel otherwise.
     *
     * A workspace URL can carry a segment that names no account: a stale link, a typo, or a browser following a
     * redirect the app no longer serves. The workspace not-found page renders inside the workspace layout, so the
     * navigation is built while that segment is still on the URL — without this, it is carried into every link and
     * one wrong URL turns the whole navigation into wrong URLs.
     *
     * Validates the shape only, not the workspace: an account the workspace does not hold is still a scope the app
     * serves, and `LayoutWorkspaceAccount` owns that failure. It is the same shape check that layout applies, so a
     * segment this accepts is one the route resolves.
     * @param accountId - Account segment of the URL, if any.
     * @returns The account segment, or the aggregated sentinel when it names no account scope.
     */
    resolveAccountScope = (accountId?: string): string => {
        if (accountId == null || accountId === workspaceAllAccountsSegment) {
            return workspaceAllAccountsSegment;
        }

        const { network, address } = daoUtils.parseDaoId(accountId);
        const isAccountId =
            networkUtils.isValidNetwork(network) &&
            addressUtils.isAddress(address);

        return isAccountId ? accountId : workspaceAllAccountsSegment;
    };

    /**
     * Section of an account-scoped workspace URL, i.e. the segment following the account.
     *
     * Read from the pathname rather than from a route parameter because a section is a static segment and therefore
     * never a parameter. It is what lets an account change keep the reader on the section being looked at, the
     * mirror of `navigationWorkspaceUtils.buildLinks` keeping the account on a section change.
     * @param pathname - Pathname of a workspace page, `/workspace/{workspaceId}/{accountId}/{section}`.
     * @returns The section, or undefined when the pathname names none.
     */
    getAccountScopeSection = (pathname: string): string | undefined => {
        const [base, , , section] = pathname
            .split('/')
            .filter((segment) => segment !== '');

        return base === 'workspace' ? section : undefined;
    };

    /**
     * Whether a URL segment names a section the app has a route for (`workspaceAccountSections`), narrowing it for
     * `isSectionServed`.
     * @param section - Section segment of an account-scoped workspace URL, e.g. from `getAccountScopeSection`.
     * @returns True when the segment is a known section.
     */
    isAccountSection = (section: string): section is WorkspaceAccountSection =>
        (workspaceAccountSections as readonly string[]).includes(section);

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
     * URL of the current page in another workspace: only the workspace segment changes, so the account, the section,
     * every deeper segment and the query string are kept.
     *
     * Opens a link to a workspace the reader does not have (e.g. shared from another device) in one they do have,
     * on the same page.
     *
     * @param pathname - Pathname of a workspace page, `/workspace/{workspaceId}/…`.
     * @param workspaceId - ID of the workspace to open the page in.
     * @param query - Optional query string of the current URL, without the leading `?`.
     * @returns The URL of the same page in the given workspace, or the workspace URL when the pathname is not a
     * workspace page.
     */
    getWorkspaceSwapUrl = (
        pathname: string,
        workspaceId: string,
        query?: string,
    ): string => {
        const [base, , ...pathSegments] = pathname
            .split('/')
            .filter((segment) => segment !== '');

        if (base !== 'workspace') {
            return this.getWorkspaceUrl(workspaceId);
        }

        const path =
            pathSegments.length > 0 ? pathSegments.join('/') : undefined;
        const url = this.getWorkspaceUrl(workspaceId, path);

        return query != null && query !== '' ? `${url}?${query}` : url;
    };

    /**
     * Slugifies the given value into a URL-safe workspace ID candidate.
     * @param value - Value to slugify, e.g. the workspace name.
     * @returns The slugified value, or a generic fallback when the value has no slug-safe character.
     */
    slugify = (value: string): string => {
        const slug = value
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');

        return slug === '' ? fallbackWorkspaceSlug : slug;
    };

    /**
     * Builds the ID of a workspace from its name, suffixing it to avoid collisions with the existing workspaces.
     * @param name - Name of the workspace.
     * @param existingIds - IDs of the workspaces already stored on the registry.
     * @returns An ID not present on the given existing IDs.
     */
    buildWorkspaceId = (name: string, existingIds: string[] = []): string => {
        const slug = this.slugify(name);
        // A workspace that took a demo ID would open the fixture in its place, so those are never handed out.
        const takenIds = [...existingIds, ...Object.keys(workspaceDemoFixture)];

        if (!takenIds.includes(slug)) {
            return slug;
        }

        let suffix = 2;
        while (takenIds.includes(`${slug}-${suffix.toString()}`)) {
            suffix += 1;
        }

        return `${slug}-${suffix.toString()}`;
    };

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
