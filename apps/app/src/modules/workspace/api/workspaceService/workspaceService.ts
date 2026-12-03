// biome-ignore-all lint/suspicious/useAwait: async keeps the service contract of a real backend over the sync storage.
import { addressUtils } from '@aragon/gov-ui-kit';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import type { IResource } from '@/shared/api/daoService';
import { networkUtils } from '@/shared/utils/networkUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';
import {
    type IWorkspace,
    type IWorkspaceAccount,
    type IWorkspaceAccountMetadata,
    type IWorkspaceTarget,
    WorkspaceAccountType,
    WorkspaceRegistryScope,
} from './domain';
import type {
    IAddWorkspaceAccountParams,
    IAddWorkspaceAccountsParams,
    ICreateWorkspaceParams,
    IEnsureDefaultWorkspaceResult,
    IGetWorkspaceParams,
    IRemoveWorkspaceAccountParams,
    IUpdateWorkspaceDetailsParams,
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

type WorkspaceRegistry = Record<string, IWorkspace>;

interface IWorkspaceStorage {
    storage: Storage;
    key: string;
}

/**
 * Version of the single-workspace export format, bumped on breaking changes to it.
 */
const workspaceExportVersion = 1;

const isOptionalString = (value: unknown) =>
    value == null || typeof value === 'string';

const isWorkspaceLink = (value: unknown): value is IResource => {
    if (value == null || typeof value !== 'object') {
        return false;
    }

    const link = value as Partial<IResource>;

    return (
        typeof link.name === 'string' &&
        typeof link.url === 'string' &&
        URL.canParse(link.url) &&
        ['http:', 'https:'].includes(new URL(link.url).protocol)
    );
};

const isWorkspaceAccountMetadata = (
    value: unknown,
): value is IWorkspaceAccountMetadata => {
    if (value == null || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }

    const metadata = value as Partial<IWorkspaceAccountMetadata>;

    return (
        typeof metadata.name === 'string' &&
        isOptionalString(metadata.description) &&
        isOptionalString(metadata.avatar) &&
        isOptionalString(metadata.metadataUri) &&
        (metadata.links == null ||
            (Array.isArray(metadata.links) &&
                metadata.links.every(isWorkspaceLink)))
    );
};

const isWorkspaceAccount = (value: unknown): value is IWorkspaceAccount => {
    if (value == null || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }

    const account = value as Partial<IWorkspaceAccount>;

    return (
        typeof account.id === 'string' &&
        Object.values(WorkspaceAccountType).includes(
            account.type as WorkspaceAccountType,
        ) &&
        typeof account.network === 'string' &&
        networkUtils.isValidNetwork(account.network) &&
        typeof account.address === 'string' &&
        addressUtils.isAddress(account.address) &&
        account.id ===
            workspaceUtils.buildAccountId({
                network: account.network,
                address: account.address,
            }) &&
        (account.metadata == null ||
            isWorkspaceAccountMetadata(account.metadata))
    );
};

const isWorkspaceTarget = (value: unknown): value is IWorkspaceTarget => {
    if (value == null || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }

    const target = value as Partial<IWorkspaceTarget>;

    return (
        typeof target.network === 'string' &&
        networkUtils.isValidNetwork(target.network) &&
        typeof target.address === 'string' &&
        addressUtils.isAddress(target.address)
    );
};

const isWorkspaceBody = (value: unknown): value is Omit<IWorkspace, 'id'> => {
    if (value == null || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }

    const workspace = value as Partial<IWorkspace>;

    return (
        typeof workspace.name === 'string' &&
        typeof workspace.description === 'string' &&
        (workspace.avatar == null || typeof workspace.avatar === 'string') &&
        Array.isArray(workspace.links) &&
        workspace.links.every(isWorkspaceLink) &&
        Array.isArray(workspace.accounts) &&
        workspace.accounts.every(isWorkspaceAccount) &&
        Array.isArray(workspace.targets) &&
        workspace.targets.every(isWorkspaceTarget)
    );
};

const isWorkspace = (id: string, value: unknown): value is IWorkspace =>
    isWorkspaceBody(value) && (value as Partial<IWorkspace>).id === id;

const parseWorkspaceExport = (rawExport: string): Omit<IWorkspace, 'id'> => {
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

    return workspace;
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

    return normalised as WorkspaceRegistry;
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

    createWorkspace = async (
        params: ICreateWorkspaceParams,
    ): Promise<IWorkspace> => {
        const { body } = params;

        const target = this.getStorage(WorkspaceRegistryScope.PERSISTENT);
        const workspaces = this.getStoredWorkspaces(target);
        const id = crypto.randomUUID();
        const workspace: IWorkspace = { ...body, id };

        this.persistWorkspaces({ ...workspaces, [id]: workspace }, target);

        return workspace;
    };

    /**
     * Appends an account to a stored workspace. See `addWorkspaceAccounts`.
     *
     * @throws {AragonBackendServiceError} `notFoundCode` when the workspace is not stored, `workspaceStorageError`
     * when local storage rejects to write.
     */
    addWorkspaceAccount = async (
        params: IAddWorkspaceAccountParams,
    ): Promise<IWorkspace> => {
        const { urlParams, body } = params;

        return this.addWorkspaceAccounts({
            urlParams,
            body: { accounts: [body.account] },
        });
    };

    /**
     * Appends accounts to a stored workspace, reading and writing the registry in one step rather than taking the
     * whole workspace from the caller, so a change stored since the caller read it (e.g. from another tab) is kept.
     * An account the workspace already holds, or one listed twice, is not added twice. Nothing is written when no
     * account is new.
     *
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

        const workspace: IWorkspace = { ...storedWorkspace, accounts };
        this.persistWorkspaces({ ...workspaces, [id]: workspace }, target);

        return workspace;
    };

    /**
     * Replaces the details of a stored workspace, keeping its accounts and targets as stored.
     *
     * @throws {AragonBackendServiceError} `notFoundCode` when the workspace is not stored, `workspaceStorageError`
     * when browser storage rejects the write.
     */
    updateWorkspaceDetails = async (
        params: IUpdateWorkspaceDetailsParams,
    ): Promise<IWorkspace> => {
        const { urlParams, body } = params;
        const { id } = urlParams;

        const target = this.getWorkspaceStorage(id);
        const workspaces = this.getStoredWorkspaces(target);
        const storedWorkspace = workspaces[id];

        if (storedWorkspace == null) {
            throw this.buildNotFoundError(id);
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
     * Serialises one workspace, without its ID, for `importWorkspace`.
     *
     * @throws {AragonBackendServiceError} `notFoundCode` when the workspace is not stored.
     */
    exportWorkspace = async (params: IGetWorkspaceParams): Promise<string> => {
        const { id: _id, ...workspace } = await this.getWorkspace(params);
        const links = workspace.links.map((link) => ({
            ...link,
            url: workspaceUtils.ensureUrlProtocol(link.url),
        }));
        const workspaceExport: IWorkspaceExport = {
            version: workspaceExportVersion,
            workspace: { ...workspace, links },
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
            this.getStoredWorkspaces(this.getPersistentStorage()),
            null,
            2,
        );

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

        try {
            storage.setItem(key, JSON.stringify(workspaces));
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

    private buildNotFoundError = (id: string) =>
        new AragonBackendServiceError(
            AragonBackendServiceError.notFoundCode,
            `Workspace not found (id=${id})`,
            404,
        );
}

export const workspaceService = new WorkspaceService();
