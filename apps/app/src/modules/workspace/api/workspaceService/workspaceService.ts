// biome-ignore-all lint/suspicious/useAwait: async keeps the service contract of a real backend over the sync storage.
import { addressUtils, checkLabel, normalizeName } from '@aragon/gov-ui-kit';
import { permissionEntityUtils } from '@/modules/settings/utils/permissionEntityUtils';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import type { IResource } from '@/shared/api/daoService';
import { networkUtils } from '@/shared/utils/networkUtils';
import { workspaceAliasUtils } from '../../utils/workspaceAliasUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';
import {
    type IWorkspace,
    type IWorkspaceAccount,
    type IWorkspaceAlias,
    type IWorkspaceTarget,
    WorkspaceAccountType,
    WorkspaceRegistryScope,
} from './domain';
import type {
    IAddWorkspaceAccountParams,
    IAddWorkspaceAccountsParams,
    ICreateWorkspaceParams,
    IDeleteWorkspaceParams,
    IEnsureDefaultWorkspaceResult,
    IGetWorkspaceParams,
    IRemoveWorkspaceAccountParams,
    IRemoveWorkspaceAliasParams,
    IUpdateWorkspaceDetailsParams,
    IUpsertWorkspaceAliasParams,
    IWorkspaceExport,
} from './workspaceService.api';

/**
 * Persistent registry key for workspaces created through the normal app flow.
 */
export const workspaceStorageKey = 'aragon-workspaces';

const sessionWorkspaceStorageKey = 'aragon-session-workspaces';

/**
 * Name of the default workspace. Stored data the user can rename, so not translated.
 */
export const defaultWorkspaceName = 'My workspace';

const workspaceNameTakenCode = 'workspaceNameTaken';

// Two workspace names are the same name when they compare equal as the address book compares names: trimmed, ignoring
// case and look-alike characters.
const workspaceNameKey = normalizeName;

/**
 * Whether an error is the refusal of a workspace name another workspace of the registry has.
 */
export const isWorkspaceNameTaken = (error: unknown) =>
    error instanceof AragonBackendServiceError &&
    error.code === workspaceNameTakenCode;

type WorkspaceRegistry = Record<string, IWorkspace>;

interface IWorkspaceStorage {
    storage: Storage;
    key: string;
}

/**
 * Version of the single-workspace export format, bumped on breaking changes to it. Only this version imports.
 */
const workspaceExportVersion = 3;

/**
 * Limits of an imported file, so a hostile file cannot fill the browser storage.
 */
const maxImportFileBytes = 1_000_000;
const maxWorkspacesPerFile = 100;
const maxAliasesPerFile = 5000;

// Keys that would change the prototype of a registry built from a file.
const reservedWorkspaceIds = ['__proto__', 'constructor', 'prototype'];

const requireFileWithinLimit = (rawFile: string) => {
    // Checked before parsing: parsing is what a large file would make expensive.
    if (new Blob([rawFile]).size > maxImportFileBytes) {
        throw new Error('The selected file is too large (1 MB at most).');
    }
};

/**
 * Whether a record holds no key other than the known ones. A file is rebuilt from known fields only, so a field the app
 * does not know is a reason to reject it, never something stored and exported again.
 */
const hasOnlyKeys = (value: object, keys: readonly string[]) =>
    Object.keys(value).every((key) => keys.includes(key));

const linkKeys = ['name', 'url'];
const accountKeys = ['id', 'type', 'address', 'network', 'metadataUri'];
const targetKeys = ['address', 'network'];
const workspaceKeys = [
    'id',
    'name',
    'description',
    'avatar',
    'links',
    'accounts',
    'targets',
    'aliases',
];

const pickLink = (link: IResource): IResource => ({
    name: link.name,
    url: link.url,
});

const pickAccount = ({
    id,
    type,
    address,
    network,
    metadataUri,
}: IWorkspaceAccount): IWorkspaceAccount => ({
    id,
    type,
    address,
    network,
    ...(metadataUri != null && { metadataUri }),
});

/**
 * Copies the known fields of a stored workspace, so a field the app does not know is never exported.
 */
const pickWorkspaceFields = (
    workspace: IWorkspace,
): Omit<IWorkspace, 'id'> => ({
    name: workspace.name,
    description: workspace.description,
    avatar: workspace.avatar,
    links: workspace.links.map((link) => ({
        ...pickLink(link),
        url: workspaceUtils.ensureUrlProtocol(link.url),
    })),
    accounts: workspace.accounts.map(pickAccount),
    targets: workspace.targets.map(({ address, network }) => ({
        address,
        network,
    })),
    aliases: (workspace.aliases ?? []).map(
        ({
            address,
            name,
            network,
            updatedAt,
            description,
            avatar,
            links,
        }) => ({
            address,
            name,
            network,
            updatedAt,
            ...(description !== undefined && { description }),
            ...(avatar !== undefined && { avatar }),
            ...(links !== undefined && { links: links.map(pickLink) }),
        }),
    ),
});

const isWorkspaceLink = (value: unknown): value is IResource => {
    if (value == null || typeof value !== 'object') {
        return false;
    }

    const link = value as Partial<IResource>;

    return (
        hasOnlyKeys(link, linkKeys) &&
        typeof link.name === 'string' &&
        typeof link.url === 'string' &&
        URL.canParse(link.url) &&
        ['http:', 'https:'].includes(new URL(link.url).protocol)
    );
};

const isWorkspaceAccount = (value: unknown): value is IWorkspaceAccount => {
    if (value == null || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }

    const account = value as Partial<IWorkspaceAccount>;

    return (
        hasOnlyKeys(account, accountKeys) &&
        typeof account.id === 'string' &&
        (account.metadataUri == null ||
            typeof account.metadataUri === 'string') &&
        Object.values(WorkspaceAccountType).includes(
            account.type as WorkspaceAccountType,
        ) &&
        typeof account.network === 'string' &&
        networkUtils.isValidNetwork(account.network) &&
        typeof account.address === 'string' &&
        addressUtils.isAddress(account.address) &&
        !permissionEntityUtils.isUnnameable(account.address) &&
        account.id ===
            workspaceUtils.buildAccountId({
                network: account.network,
                address: account.address,
            })
    );
};

const isWorkspaceTarget = (value: unknown): value is IWorkspaceTarget => {
    if (value == null || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }

    const target = value as Partial<IWorkspaceTarget>;

    return (
        hasOnlyKeys(target, targetKeys) &&
        typeof target.network === 'string' &&
        networkUtils.isValidNetwork(target.network) &&
        typeof target.address === 'string' &&
        addressUtils.isAddress(target.address)
    );
};

type WorkspaceDetails = Pick<
    IWorkspace,
    'name' | 'description' | 'avatar' | 'links'
>;

// The workspace's own name and details: its name passes the checks of every name (`checkLabel`), not empty and short;
// its description, avatar and links are held to the bounds of an alias's details.
const isValidWorkspaceDetails = (workspace: WorkspaceDetails) => {
    const { name, description, avatar, links } = workspace;

    if (
        name.trim() === '' ||
        name.length > workspaceAliasUtils.maxDisplayNameLength ||
        !checkLabel({ label: name }).ok
    ) {
        return false;
    }

    try {
        workspaceAliasUtils.parseDetails({
            description,
            avatar: avatar ?? undefined,
            links,
        });
        return true;
    } catch {
        return false;
    }
};

// The details as they are saved and checked: each link with its protocol.
const withLinkProtocols = <TDetails extends WorkspaceDetails>(
    details: TDetails,
): TDetails => ({
    ...details,
    links: details.links.map((link) => ({
        ...link,
        url: workspaceUtils.ensureUrlProtocol(link.url),
    })),
});

const requireValidWorkspaceDetails = (workspace: WorkspaceDetails) => {
    if (!isValidWorkspaceDetails(workspace)) {
        throw new Error('The name or details of the workspace are not valid.');
    }
};

const isWorkspaceBody = (value: unknown): value is Omit<IWorkspace, 'id'> => {
    if (value == null || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }

    const workspace = value as Partial<IWorkspace>;

    return (
        hasOnlyKeys(workspace, workspaceKeys) &&
        typeof workspace.name === 'string' &&
        typeof workspace.description === 'string' &&
        (workspace.avatar == null || typeof workspace.avatar === 'string') &&
        Array.isArray(workspace.links) &&
        workspace.links.every(isWorkspaceLink) &&
        Array.isArray(workspace.accounts) &&
        workspace.accounts.every(isWorkspaceAccount) &&
        Array.isArray(workspace.targets) &&
        workspace.targets.every(isWorkspaceTarget) &&
        isValidWorkspaceDetails(workspace as IWorkspace)
    );
};

const isWorkspace = (id: string, value: unknown): value is IWorkspace =>
    isWorkspaceBody(value) && (value as Partial<IWorkspace>).id === id;

const parseWorkspaceExport = (rawExport: string): Omit<IWorkspace, 'id'> => {
    requireFileWithinLimit(rawExport);
    let parsed: unknown;

    try {
        parsed = JSON.parse(rawExport);
    } catch (error) {
        throw new Error('The selected file is not valid JSON.', {
            cause: error,
        });
    }

    const workspaceExport = parsed as Partial<IWorkspaceExport> | null;

    if (
        workspaceExport?.version !== workspaceExportVersion ||
        !isWorkspaceBody(workspaceExport.workspace)
    ) {
        throw new Error('The selected file is not a valid workspace export.');
    }

    const { id: _id, ...workspace } = workspaceExport.workspace as IWorkspace;
    const aliases = workspaceAliasUtils.parse(
        workspace.aliases ?? [],
        Date.now(),
    );

    return { ...workspace, aliases };
};

/**
 * Adds a protocol to the links of a stored workspace, the same repair the single-workspace export does. Done on the
 * way in rather than on export, so registries downloaded before it stay importable and the export shape is unchanged.
 */
const normaliseWorkspaceLinks = (value: unknown): unknown => {
    if (value == null || typeof value !== 'object' || Array.isArray(value)) {
        return value;
    }

    const workspace = value as { links?: unknown };
    if (!Array.isArray(workspace.links)) {
        return value;
    }

    return {
        ...workspace,
        links: workspace.links.map((link) => {
            if (link == null || typeof link !== 'object') {
                return link;
            }

            const { url } = link as { url?: unknown };
            if (typeof url !== 'string') {
                return link;
            }

            return { ...link, url: workspaceUtils.ensureUrlProtocol(url) };
        }),
    };
};

const parseWorkspaceRegistry = (rawRegistry: string): WorkspaceRegistry => {
    requireFileWithinLimit(rawRegistry);
    let parsed: unknown;

    try {
        parsed = JSON.parse(rawRegistry);
    } catch (error) {
        throw new Error('The selected file is not valid JSON.', {
            cause: error,
        });
    }

    if (parsed == null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('The selected file is not a valid workspace registry.');
    }

    const ids = Object.keys(parsed);

    if (
        ids.length > maxWorkspacesPerFile ||
        ids.some((id) => reservedWorkspaceIds.includes(id))
    ) {
        throw new Error('The selected file is not a valid workspace registry.');
    }

    const normalised = Object.fromEntries(
        Object.entries(parsed).map(([id, workspace]) => [
            id,
            normaliseWorkspaceLinks(workspace),
        ]),
    );

    if (
        !Object.entries(normalised).every(([id, workspace]) =>
            isWorkspace(id, workspace),
        )
    ) {
        throw new Error('The selected file is not a valid workspace registry.');
    }

    const registry = normalised as WorkspaceRegistry;
    const importedAt = Date.now();
    let aliasCount = 0;

    for (const workspace of Object.values(registry)) {
        if (workspace.aliases != null) {
            workspace.aliases = workspaceAliasUtils.parse(
                workspace.aliases,
                importedAt,
            );
            aliasCount += workspace.aliases.length;
        }
    }

    if (aliasCount > maxAliasesPerFile) {
        throw new Error(
            `The selected file holds more than ${maxAliasesPerFile} aliases.`,
        );
    }

    return registry;
};
/**
 * Workspace API.
 *
 * There is no workspace endpoint on the backend yet, so this service resolves workspaces from a browser registry:
 * persistent local storage, or a tab-scoped registry holding the demo workspaces. A workspace's registry follows from
 * its ID (see `workspaceUtils.getRegistryScope`), the list takes it from the caller, and new workspaces are always
 * persisted. The route is never read here, so a query key built from the same scope always matches what is read.
 * It is intentionally shaped like the other services (async, throws the same error type) so that swapping browser
 * storage for a real request is a single-method change and no consumer needs to be touched.
 *
 * Browser storage is only available on the client, therefore every method rejects when called on the server. This is
 * why the workspace pages must not prefetch workspaces (see `docs/projectDocs/createWorkspace.md`).
 */
class WorkspaceService {
    getWorkspace = async (params: IGetWorkspaceParams): Promise<IWorkspace> => {
        const { id } = params.urlParams;

        const workspace = this.getStoredWorkspaces(
            this.getWorkspaceStorage(id),
        )[id];

        if (workspace == null) {
            throw this.buildNotFoundError(id);
        }

        return workspace;
    };

    getWorkspaceList = async (
        scope: WorkspaceRegistryScope,
    ): Promise<IWorkspace[]> =>
        Object.values(this.getStoredWorkspaces(this.getStorage(scope)));

    /**
     * Returns the default workspace, the first one of the persistent registry, and creates an empty "My workspace"
     * first when the registry holds none, so the app always has a workspace to open.
     *
     * Reading and writing happen in one step, so calls racing in the same tab never create two default workspaces.
     *
     * @throws {AragonBackendServiceError} `workspaceStorageError` when browser storage rejects the write.
     */
    ensureDefaultWorkspace =
        async (): Promise<IEnsureDefaultWorkspaceResult> => {
            const target = this.getStorage(WorkspaceRegistryScope.PERSISTENT);
            const workspaces = this.getStoredWorkspaces(target);
            const [storedDefault] = Object.values(workspaces);

            if (storedDefault != null) {
                return { workspace: storedDefault, isCreated: false };
            }

            const workspace = this.buildDefaultWorkspace();
            this.persistWorkspaces({ [workspace.id]: workspace }, target);

            return { workspace, isCreated: true };
        };

    /**
     * The first name no workspace of the registry new workspaces go to has: `base`, else `base 2`, `base 3`, and so on.
     */
    getFreeWorkspaceName = (base: string): string => {
        const workspaces = this.getStoredWorkspaces(
            this.getStorage(WorkspaceRegistryScope.PERSISTENT),
        );
        const taken = new Set(
            Object.values(workspaces).map((workspace) =>
                workspaceNameKey(workspace.name),
            ),
        );
        let name = base;

        for (let number = 2; taken.has(workspaceNameKey(name)); number++) {
            name = `${base} ${number}`;
        }

        return name;
    };

    createWorkspace = async (
        params: ICreateWorkspaceParams,
    ): Promise<IWorkspace> => {
        const body = withLinkProtocols(params.body);
        requireValidWorkspaceDetails(body);

        const target = this.getStorage(WorkspaceRegistryScope.PERSISTENT);
        const workspaces = this.getStoredWorkspaces(target);
        this.requireFreeName(workspaces, body.name);
        const id = crypto.randomUUID();
        const workspace: IWorkspace = { ...body, id };

        this.persistWorkspaces({ ...workspaces, [id]: workspace }, target);

        return workspace;
    };

    /**
     * Appends an account to a stored workspace. See `addWorkspaceAccounts`.
     *
     * @throws {Error} when the details are not valid, or the workspace holds too many names.
     * @throws {AragonBackendServiceError} `notFoundCode` when the workspace is not stored, `workspaceStorageError`
     * when local storage rejects to write.
     */
    addWorkspaceAccount = async (
        params: IAddWorkspaceAccountParams,
    ): Promise<IWorkspace> => {
        const { urlParams, body } = params;

        return this.addWorkspaceAccounts({
            urlParams,
            body: {
                accounts: [body.account],
                ...(body.details && {
                    details: { [body.account.id]: body.details },
                }),
            },
        });
    };

    /**
     * Appends accounts to a stored workspace, reading and writing the registry in one step rather than taking the
     * whole workspace from the caller, so a change stored since the caller read it (e.g. from another tab) is kept.
     * An account the workspace already holds, or one listed twice, is not added twice. Nothing is written when no
     * account is new. Only a new account's details are saved: the name of an account already held stays as it is.
     *
     * @throws {Error} when the details are not valid, or the workspace holds too many names.
     * @throws {AragonBackendServiceError} `notFoundCode` when the workspace is not stored, `workspaceStorageError`
     * when local storage rejects to write.
     */
    addWorkspaceAccounts = async (
        params: IAddWorkspaceAccountsParams,
    ): Promise<IWorkspace> => {
        const { urlParams, body } = params;
        const { id } = urlParams;

        const target = this.getWorkspaceStorage(id);
        const workspaces = this.getStoredWorkspaces(target);
        const storedWorkspace = workspaces[id];

        if (storedWorkspace == null) {
            throw this.buildNotFoundError(id);
        }

        const accounts = body.accounts.reduce<IWorkspaceAccount[]>(
            (current, account) =>
                current.some((heldAccount) =>
                    workspaceUtils.isSameNetworkAddress(heldAccount, account),
                )
                    ? current
                    : [...current, account],
            storedWorkspace.accounts,
        );

        if (accounts.length === storedWorkspace.accounts.length) {
            return storedWorkspace;
        }

        const aliases = accounts
            .slice(storedWorkspace.accounts.length)
            .reduce(
                (current, account) =>
                    workspaceAliasUtils.addAccount(
                        current,
                        account,
                        body.details?.[account.id],
                    ),
                storedWorkspace.aliases ?? [],
            );
        const workspace: IWorkspace = { ...storedWorkspace, accounts, aliases };

        this.persistWorkspaces({ ...workspaces, [id]: workspace }, target);

        return workspace;
    };

    /**
     * Replaces the details of a stored workspace, keeping its accounts and targets as stored.
     *
     * @throws {Error} when the name or details are not valid.
     * @throws {AragonBackendServiceError} `notFoundCode` when the workspace is not stored, `workspaceStorageError`
     * when browser storage rejects the write.
     */
    updateWorkspaceDetails = async (
        params: IUpdateWorkspaceDetailsParams,
    ): Promise<IWorkspace> => {
        const { id } = params.urlParams;
        const body = withLinkProtocols(params.body);
        requireValidWorkspaceDetails(body);

        const target = this.getWorkspaceStorage(id);
        const workspaces = this.getStoredWorkspaces(target);
        const storedWorkspace = workspaces[id];

        if (storedWorkspace == null) {
            throw this.buildNotFoundError(id);
        }

        // Checked only when the name changes: an older registry may already hold two workspaces of one name, and saving
        // a description or an avatar must not fail on it.
        if (
            workspaceNameKey(body.name) !==
            workspaceNameKey(storedWorkspace.name)
        ) {
            this.requireFreeName(workspaces, body.name, id);
        }
        const workspace: IWorkspace = { ...storedWorkspace, ...body, id };
        this.persistWorkspaces({ ...workspaces, [id]: workspace }, target);

        return workspace;
    };

    /**
     * Removes an account from a stored workspace. A workspace not holding the account is returned unchanged.
     *
     * @throws {AragonBackendServiceError} `notFoundCode` when the workspace is not stored, `workspaceStorageError`
     * when browser storage rejects the write.
     */
    removeWorkspaceAccount = async (
        params: IRemoveWorkspaceAccountParams,
    ): Promise<IWorkspace> => {
        const { urlParams, body } = params;
        const { id } = urlParams;

        const target = this.getWorkspaceStorage(id);
        const workspaces = this.getStoredWorkspaces(target);
        const storedWorkspace = workspaces[id];

        if (storedWorkspace == null) {
            throw this.buildNotFoundError(id);
        }

        const accounts = storedWorkspace.accounts.filter(
            (account) => account.id !== body.accountId,
        );

        if (accounts.length === storedWorkspace.accounts.length) {
            return storedWorkspace;
        }

        const workspace: IWorkspace = { ...storedWorkspace, accounts };
        this.persistWorkspaces({ ...workspaces, [id]: workspace }, target);

        return workspace;
    };

    /**
     * Removes a workspace, with its account list and address book, from the persistent registry. The accounts
     * themselves are not affected. A demo workspace cannot be deleted: its registry is a session fixture.
     *
     * @throws {AragonBackendServiceError} `notFoundCode` when the workspace is not stored, or is a demo workspace;
     * `workspaceStorageError` when browser storage rejects the write.
     */
    deleteWorkspace = async (params: IDeleteWorkspaceParams): Promise<void> => {
        const { id } = params.urlParams;

        // Checked first: reaching the persistent registry drops the demo registry.
        if (
            workspaceUtils.getRegistryScope(id) === WorkspaceRegistryScope.DEMO
        ) {
            throw this.buildNotFoundError(id);
        }

        const target = this.getStorage(WorkspaceRegistryScope.PERSISTENT);
        const { [id]: storedWorkspace, ...workspaces } =
            this.getStoredWorkspaces(target);

        if (storedWorkspace == null) {
            throw this.buildNotFoundError(id);
        }

        this.persistWorkspaces(workspaces, target);
    };

    /**
     * Saves a name for an address in a workspace, or edits the one of the same address and network. The registry is
     * read and written in one step, like the account methods.
     *
     * @throws {Error} when the address, name or network is not valid, or the workspace holds too many names.
     * @throws {AragonBackendServiceError} `notFoundCode` when the workspace is not stored, `workspaceStorageError`
     * when browser storage rejects the write (the stored registry is left as it was).
     */
    upsertWorkspaceAlias = async (
        params: IUpsertWorkspaceAliasParams,
    ): Promise<IWorkspace> => {
        const { id } = params.urlParams;

        return this.changeAliases(id, (aliases) =>
            workspaceAliasUtils.upsert(aliases, params.body, Date.now()),
        );
    };

    /**
     * Removes the name of an address and network from a workspace. A workspace without it is returned unchanged.
     *
     * @throws {AragonBackendServiceError} `notFoundCode` when the workspace is not stored, `workspaceStorageError`
     * when browser storage rejects the write.
     */
    removeWorkspaceAlias = async (
        params: IRemoveWorkspaceAliasParams,
    ): Promise<IWorkspace> => {
        const { id } = params.urlParams;

        return this.changeAliases(id, (aliases) =>
            workspaceAliasUtils.remove(aliases, params.body),
        );
    };

    /**
     * Serialises one workspace, without its ID, for `importWorkspace`.
     *
     * @throws {AragonBackendServiceError} `notFoundCode` when the workspace is not stored.
     */
    exportWorkspace = async (params: IGetWorkspaceParams): Promise<string> => {
        const workspace = await this.getWorkspace(params);
        const workspaceExport: IWorkspaceExport = {
            version: workspaceExportVersion,
            workspace: pickWorkspaceFields(workspace),
        };

        return JSON.stringify(workspaceExport, null, 2);
    };

    /**
     * Stores an exported workspace as a new workspace with its own ID, never overwriting a stored one. It always
     * lands on the persistent registry, whatever route it is imported from.
     *
     * @throws {Error} when the file is not a valid workspace export.
     * @throws {AragonBackendServiceError} `workspaceStorageError` when browser storage rejects the write.
     */
    importWorkspace = async (rawExport: string): Promise<IWorkspace> => {
        const body = parseWorkspaceExport(rawExport);
        this.requireWindow();

        const localStorageTarget = this.getPersistentStorage();
        const workspaces = this.getStoredWorkspaces(localStorageTarget);
        this.requireFreeName(workspaces, body.name);
        const id = crypto.randomUUID();
        const workspace: IWorkspace = { ...body, id };

        this.persistWorkspaces(
            { ...workspaces, [id]: workspace },
            localStorageTarget,
        );

        return workspace;
    };

    /**
     * The registry the file formats describe: the persistent one. Unlike `getStorage`, it leaves the demo registry in
     * place, as the debug panel and the workspace import also run on demo pages.
     */
    private getPersistentStorage = (): IWorkspaceStorage => {
        this.requireWindow();

        return { storage: localStorage, key: workspaceStorageKey };
    };

    exportWorkspaceRegistry = async (): Promise<string> =>
        JSON.stringify(
            Object.fromEntries(
                Object.entries(
                    this.getStoredWorkspaces(this.getPersistentStorage()),
                ).map(([id, workspace]) => [
                    id,
                    { id, ...pickWorkspaceFields(workspace) },
                ]),
            ),
            null,
            2,
        );

    /**
     * Reads a file to import. A file over the size limit is refused before it is read, so it never fills memory.
     *
     * @throws {Error} when the file is too large.
     */
    readImportFile = async (file: File): Promise<string> => {
        if (file.size > maxImportFileBytes) {
            throw new Error('The selected file is too large (1 MB at most).');
        }

        return file.text();
    };

    // A raw debug tool: it does not refuse workspaces that share a name.
    importWorkspaceRegistry = async (
        rawRegistry: string,
        merge = false,
    ): Promise<IWorkspace[]> => {
        const target = this.getPersistentStorage();
        const imported = parseWorkspaceRegistry(rawRegistry);
        // A demo ID would be listed here but read from the demo registry, so it could never be opened. Checked here
        // and not in the parser, which also loads the demo fixture.
        const demoIds = Object.keys(imported).filter(
            (id) =>
                workspaceUtils.getRegistryScope(id) ===
                WorkspaceRegistryScope.DEMO,
        );

        if (demoIds.length > 0) {
            throw new Error(
                `The registry uses reserved demo IDs: ${demoIds.join(', ')}.`,
            );
        }

        const workspaces = merge
            ? { ...this.getStoredWorkspaces(target), ...imported }
            : imported;

        this.persistWorkspaces(workspaces, target);

        return Object.values(workspaces);
    };

    /**
     * Removes the persistent registry (`aragon-workspaces`); the demo session registry is left alone.
     *
     * @throws {AragonBackendServiceError} `workspaceStorageError` when browser storage rejects the removal.
     */
    deleteWorkspaceRegistry = async (): Promise<void> => {
        this.requireWindow();

        try {
            localStorage.removeItem(workspaceStorageKey);
        } catch (error: unknown) {
            throw this.buildStorageError(error);
        }
    };

    activateSessionWorkspaceRegistry = async (
        rawRegistry: string,
    ): Promise<void> => {
        const registry = parseWorkspaceRegistry(rawRegistry);
        this.requireWindow();

        try {
            sessionStorage.setItem(
                sessionWorkspaceStorageKey,
                JSON.stringify(registry),
            );
        } catch (error: unknown) {
            throw this.buildStorageError(error);
        }
    };

    hasSessionWorkspace = (id: string): boolean => {
        this.requireWindow();
        const rawRegistry = sessionStorage.getItem(sessionWorkspaceStorageKey);

        if (rawRegistry == null) {
            return false;
        }

        try {
            const registry = JSON.parse(rawRegistry) as WorkspaceRegistry;

            return Object.hasOwn(registry, id);
        } catch {
            return false;
        }
    };

    private changeAliases = (
        id: string,
        change: (aliases: IWorkspaceAlias[]) => IWorkspaceAlias[],
    ): IWorkspace => {
        const target = this.getWorkspaceStorage(id);
        const workspaces = this.getStoredWorkspaces(target);
        const storedWorkspace = workspaces[id];

        if (storedWorkspace == null) {
            throw this.buildNotFoundError(id);
        }

        const workspace: IWorkspace = {
            ...storedWorkspace,
            aliases: change(storedWorkspace.aliases ?? []),
        };
        this.persistWorkspaces({ ...workspaces, [id]: workspace }, target);

        return workspace;
    };

    /**
     * Builds an empty default workspace. Like every workspace, its ID is a UUID: workspace IDs end up in shared URLs,
     * so they have to be unique across devices.
     */
    private buildDefaultWorkspace = (): IWorkspace => ({
        id: crypto.randomUUID(),
        name: defaultWorkspaceName,
        description: '',
        avatar: null,
        links: [],
        accounts: [],
        targets: [],
        aliases: [],
    });

    /**
     * Returns the workspaces from the given browser registry, ignoring corrupted JSON.
     */
    private getStoredWorkspaces = (
        target: IWorkspaceStorage,
    ): Record<string, IWorkspace> => {
        const { storage, key } = target;
        const rawWorkspaces = storage.getItem(key);

        if (rawWorkspaces == null) {
            return {};
        }

        try {
            return JSON.parse(rawWorkspaces) as Record<string, IWorkspace>;
        } catch {
            return {};
        }
    };

    /**
     * Persists the given workspaces in the given browser registry, replacing the stored ones.
     * @param workspaces - Every workspace of the registry.
     * @param target - Registry to write.
     * @throws {AragonBackendServiceError} `workspaceStorageError` when browser storage rejects the write.
     */
    private persistWorkspaces = (
        workspaces: Record<string, IWorkspace>,
        target: IWorkspaceStorage,
    ) => {
        const { storage, key } = target;
        // Accounts keep only their own fields: anything stored on them before (a name) is dropped, not converted.
        const stored = Object.fromEntries(
            Object.entries(workspaces).map(([id, workspace]) => [
                id,
                { ...workspace, accounts: workspace.accounts.map(pickAccount) },
            ]),
        );

        try {
            storage.setItem(key, JSON.stringify(stored));
        } catch (error: unknown) {
            throw this.buildStorageError(error);
        }
    };

    /**
     * Returns the browser registry of the given scope. Reaching the persistent registry means the demo was left, so it
     * drops the demo registry: the next visit starts from a fresh fixture.
     */
    private getStorage = (scope: WorkspaceRegistryScope): IWorkspaceStorage => {
        this.requireWindow();

        if (scope === WorkspaceRegistryScope.DEMO) {
            return { storage: sessionStorage, key: sessionWorkspaceStorageKey };
        }

        sessionStorage.removeItem(sessionWorkspaceStorageKey);
        return { storage: localStorage, key: workspaceStorageKey };
    };

    private getWorkspaceStorage = (id: string): IWorkspaceStorage =>
        this.getStorage(workspaceUtils.getRegistryScope(id));

    private requireWindow = () => {
        if (typeof window === 'undefined') {
            throw new AragonBackendServiceError(
                'workspaceStorageUnavailable',
                'The workspace registry is only available on the client.',
                500,
            );
        }
    };

    // `AragonBackendServiceError` takes no `cause`, so the original error is kept in the description instead.
    private buildStorageError = (error: unknown) =>
        new AragonBackendServiceError(
            'workspaceStorageError',
            `Unable to persist the workspace registry (error=${String(error)})`,
            500,
        );

    /**
     * Two workspaces of a registry never share a name, compared as the address book compares names (look-alikes
     * count): a name says which workspace an address name comes from. The check of creating, renaming and importing a
     * workspace.
     *
     * @throws {AragonBackendServiceError} `workspaceNameTaken` when another workspace has the name.
     */
    private requireFreeName = (
        workspaces: WorkspaceRegistry,
        name: string,
        ownId?: string,
    ) => {
        const key = workspaceNameKey(name);
        const isTaken = Object.values(workspaces).some(
            (workspace) =>
                workspace.id !== ownId &&
                workspaceNameKey(workspace.name) === key,
        );

        if (isTaken) {
            throw new AragonBackendServiceError(
                workspaceNameTakenCode,
                'Another workspace has this name.',
                409,
            );
        }
    };

    private buildNotFoundError = (id: string) =>
        new AragonBackendServiceError(
            AragonBackendServiceError.notFoundCode,
            `Workspace not found (id=${id})`,
            404,
        );
}

export const workspaceService = new WorkspaceService();
