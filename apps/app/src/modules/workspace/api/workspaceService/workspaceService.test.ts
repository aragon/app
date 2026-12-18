import { getAddress } from 'viem';
import { ANY_ADDR } from '@/modules/settings/constants/permissionSentinels';
import { Network } from '@/shared/api/daoService';
import workspaceDemoFixture from '../../fixtures/workspaceDemo.fixture.json';
import {
    type IWorkspace,
    type IWorkspaceAccount,
    WorkspaceAccountType,
    WorkspaceRegistryScope,
} from './domain';
import {
    defaultWorkspaceName,
    workspaceService,
    workspaceStorageKey,
} from './workspaceService';
import type { ICreateWorkspaceBody } from './workspaceService.api';

describe('workspace service', () => {
    const buildBody = (
        body?: Partial<ICreateWorkspaceBody>,
    ): ICreateWorkspaceBody => ({
        name: 'New Workspace',
        description: '',
        avatar: null,
        links: [],
        accounts: [
            {
                id: 'ethereum-sepolia-0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
                type: WorkspaceAccountType.DAO,
                address: '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
                network: Network.ETHEREUM_SEPOLIA,
            },
        ],
        targets: [],
        ...body,
    });

    const getStoredWorkspaces = () =>
        JSON.parse(localStorage.getItem(workspaceStorageKey)!) as Record<
            string,
            unknown
        >;

    // The refusal of a name another workspace has.
    const nameTaken = { code: 'workspaceNameTaken', status: 409 };

    // Renames a stored workspace, so its own export imports next to it: two workspaces never share a name.
    const renameStored = (id: string) =>
        workspaceService.updateWorkspaceDetails({
            urlParams: { id },
            body: {
                name: 'Original',
                description: '',
                avatar: null,
                links: [],
            },
        });

    const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

    afterEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        window.history.replaceState(null, '', '/');
    });

    describe('getWorkspace', () => {
        it('rejects with a not-found error for an unknown workspace', async () => {
            await expect(
                workspaceService.getWorkspace({
                    urlParams: { id: 'unknown' },
                }),
            ).rejects.toMatchObject({ status: 404 });
        });

        it('resolves the workspaces persisted on local storage', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });

            const workspace = await workspaceService.getWorkspace({
                urlParams: { id: created.id },
            });

            expect(workspace).toEqual(created);
        });

        it('does not seed the default workspace on an empty registry', async () => {
            await expect(
                workspaceService.getWorkspace({
                    urlParams: { id: 'unknown' },
                }),
            ).rejects.toMatchObject({ status: 404 });

            expect(localStorage.getItem(workspaceStorageKey)).toBeNull();
        });
    });

    describe('getWorkspaceList', () => {
        it('resolves an empty list without seeding when no workspace is persisted', async () => {
            await expect(
                workspaceService.getWorkspaceList(
                    WorkspaceRegistryScope.PERSISTENT,
                ),
            ).resolves.toEqual([]);
            expect(localStorage.getItem(workspaceStorageKey)).toBeNull();
        });

        it('resolves the workspaces persisted on local storage', async () => {
            const first = await workspaceService.createWorkspace({
                body: buildBody({ name: 'First' }),
            });
            const second = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Second' }),
            });

            await expect(
                workspaceService.getWorkspaceList(
                    WorkspaceRegistryScope.PERSISTENT,
                ),
            ).resolves.toEqual([first, second]);
        });
    });

    describe('ensureDefaultWorkspace', () => {
        it('creates an empty default workspace when the registry is empty', async () => {
            const { workspace, isCreated } =
                await workspaceService.ensureDefaultWorkspace();

            expect(isCreated).toBe(true);
            expect(workspace).toEqual({
                id: expect.stringMatching(uuidPattern),
                name: defaultWorkspaceName,
                description: '',
                avatar: null,
                links: [],
                accounts: [],
                targets: [],
                aliases: [],
            });
            expect(getStoredWorkspaces()).toEqual({
                [workspace.id]: workspace,
            });
        });

        it('returns the first stored workspace without writing when the registry holds one', async () => {
            const first = await workspaceService.createWorkspace({
                body: buildBody({ name: 'First' }),
            });
            const second = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Second' }),
            });

            await expect(
                workspaceService.ensureDefaultWorkspace(),
            ).resolves.toEqual({ workspace: first, isCreated: false });
            expect(getStoredWorkspaces()).toEqual({
                [first.id]: first,
                [second.id]: second,
            });
        });

        it('creates the default workspace only once across calls', async () => {
            const [firstCall, secondCall] = await Promise.all([
                workspaceService.ensureDefaultWorkspace(),
                workspaceService.ensureDefaultWorkspace(),
            ]);

            expect(secondCall.workspace).toEqual(firstCall.workspace);
            expect(Object.keys(getStoredWorkspaces())).toHaveLength(1);
        });

        it('rejects with a storage error when local storage rejects the write', async () => {
            const setItemSpy = jest
                .spyOn(Storage.prototype, 'setItem')
                .mockImplementation(() => {
                    throw new Error('QuotaExceededError');
                });

            await expect(
                workspaceService.ensureDefaultWorkspace(),
            ).rejects.toMatchObject({ code: 'workspaceStorageError' });

            setItemSpy.mockRestore();
        });
    });

    describe('createWorkspace', () => {
        it('assigns a UUID and persists the workspace', async () => {
            const body = buildBody();

            const workspace = await workspaceService.createWorkspace({ body });

            expect(workspace).toEqual({
                ...body,
                id: expect.stringMatching(uuidPattern),
            });
            expect(getStoredWorkspaces()).toEqual({
                [workspace.id]: workspace,
            });
        });

        it('assigns a distinct ID to each workspace', async () => {
            const first = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Demo' }),
            });
            const second = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Demo 2' }),
            });

            expect(second.id).not.toEqual(first.id);
        });

        it.each(['Demo', ' demo ', 'DEMO'])(
            'refuses the name "%s" of another workspace, trimmed and ignoring case',
            async (name) => {
                await workspaceService.createWorkspace({
                    body: buildBody({ name: 'Demo' }),
                });

                const create = workspaceService.createWorkspace({
                    body: buildBody({ name }),
                });

                await expect(create).rejects.toMatchObject(nameTaken);
                expect(Object.keys(getStoredWorkspaces())).toHaveLength(1);
            },
        );

        it('keeps the previously created workspaces', async () => {
            const first = await workspaceService.createWorkspace({
                body: buildBody({ name: 'First' }),
            });
            const second = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Second' }),
            });

            expect(getStoredWorkspaces()).toEqual({
                [first.id]: first,
                [second.id]: second,
            });
        });

        it('rejects with a storage error when local storage rejects the write', async () => {
            const setItemSpy = jest
                .spyOn(Storage.prototype, 'setItem')
                .mockImplementation(() => {
                    throw new Error('QuotaExceededError');
                });

            await expect(
                workspaceService.createWorkspace({ body: buildBody() }),
            ).rejects.toMatchObject({
                code: 'workspaceStorageError',
                status: 500,
            });

            setItemSpy.mockRestore();
        });

        it('does not seed the default workspace', async () => {
            const workspace = await workspaceService.createWorkspace({
                body: buildBody(),
            });

            expect(getStoredWorkspaces()).toEqual({
                [workspace.id]: workspace,
            });
        });
    });

    describe('addWorkspaceAccount', () => {
        const safeAccount: IWorkspaceAccount = {
            id: 'ethereum-sepolia-0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
            type: WorkspaceAccountType.SAFE,
            address: '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
            network: Network.ETHEREUM_SEPOLIA,
        };

        it('appends the account to the stored workspace', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });

            const workspace = await workspaceService.addWorkspaceAccount({
                urlParams: { id: created.id },
                body: { account: safeAccount },
            });

            expect(workspace).toEqual({
                ...created,
                accounts: [...created.accounts, safeAccount],
                aliases: [],
            });
            expect(getStoredWorkspaces()).toEqual({ [created.id]: workspace });
        });

        it('saves the details of the account as the alias of its address, on its network', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });

            const workspace = await workspaceService.addWorkspaceAccount({
                urlParams: { id: created.id },
                body: {
                    account: safeAccount,
                    details: {
                        name: 'Ops Safe',
                        links: [{ name: 'Site', url: 'https://aragon.org' }],
                    },
                },
            });

            expect(workspace.accounts).toEqual([
                ...created.accounts,
                safeAccount,
            ]);
            expect(workspace.aliases).toEqual([
                expect.objectContaining({
                    address: safeAccount.address,
                    network: Network.ETHEREUM_SEPOLIA,
                    name: 'Ops Safe',
                    links: [{ name: 'Site', url: 'https://aragon.org' }],
                }),
            ]);
        });

        it('drops what a stored account still holds besides its own fields on the next write', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            const stored = getStoredWorkspaces();
            const [account] = created.accounts;
            localStorage.setItem(
                workspaceStorageKey,
                JSON.stringify({
                    ...stored,
                    [created.id]: {
                        ...created,
                        accounts: [{ ...account, metadata: { name: 'Old' } }],
                    },
                }),
            );

            await workspaceService.addWorkspaceAccount({
                urlParams: { id: created.id },
                body: { account: safeAccount },
            });

            expect(
                (getStoredWorkspaces()[created.id] as IWorkspace).accounts,
            ).toEqual([account, safeAccount]);
        });

        // The caller passes only the account, so a change stored after it read the workspace is not overwritten.
        it('keeps the changes stored since the caller read the workspace', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            await workspaceService.updateWorkspaceDetails({
                urlParams: { id: created.id },
                body: { ...buildBody(), name: 'Renamed in another tab' },
            });

            const workspace = await workspaceService.addWorkspaceAccount({
                urlParams: { id: created.id },
                body: { account: safeAccount },
            });

            expect(workspace.name).toEqual('Renamed in another tab');
        });

        it('does not add an account the workspace already holds, whatever its casing', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            const [heldAccount] = created.accounts;

            const workspace = await workspaceService.addWorkspaceAccount({
                urlParams: { id: created.id },
                body: {
                    account: {
                        ...heldAccount,
                        address: heldAccount.address.toLowerCase(),
                    },
                },
            });

            expect(workspace).toEqual(created);
            expect(getStoredWorkspaces()).toEqual({ [created.id]: created });
        });

        it('rejects with a storage error when local storage rejects the write', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            const setItemSpy = jest
                .spyOn(Storage.prototype, 'setItem')
                .mockImplementation(() => {
                    throw new Error('QuotaExceededError');
                });

            await expect(
                workspaceService.addWorkspaceAccount({
                    urlParams: { id: created.id },
                    body: { account: safeAccount },
                }),
            ).rejects.toMatchObject({
                code: 'workspaceStorageError',
                status: 500,
            });

            setItemSpy.mockRestore();
        });

        it('rejects with a not-found error for an unknown workspace', async () => {
            await expect(
                workspaceService.addWorkspaceAccount({
                    urlParams: { id: 'unknown' },
                    body: { account: safeAccount },
                }),
            ).rejects.toMatchObject({ status: 404 });
        });
    });

    describe('addWorkspaceAccounts', () => {
        const [daoAccount] = buildBody().accounts;
        const safeAccount: IWorkspaceAccount = {
            id: 'ethereum-sepolia-0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
            type: WorkspaceAccountType.SAFE,
            address: '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
            network: Network.ETHEREUM_SEPOLIA,
        };

        it('appends the accounts in one write, skipping held and repeated ones', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            const setItemSpy = jest.spyOn(Storage.prototype, 'setItem');

            const workspace = await workspaceService.addWorkspaceAccounts({
                urlParams: { id: created.id },
                body: {
                    accounts: [
                        {
                            ...daoAccount,
                            address: daoAccount.address.toLowerCase(),
                        },
                        safeAccount,
                        safeAccount,
                    ],
                },
            });

            expect(workspace).toEqual({
                ...created,
                accounts: [daoAccount, safeAccount],
                aliases: [],
            });
            expect(getStoredWorkspaces()).toEqual({ [created.id]: workspace });
            expect(setItemSpy).toHaveBeenCalledTimes(1);

            setItemSpy.mockRestore();
        });

        it('saves the name and details of each new account as its alias, on its network', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody({ accounts: [] }),
            });

            const workspace = await workspaceService.addWorkspaceAccounts({
                urlParams: { id: created.id },
                body: {
                    accounts: [safeAccount],
                    details: {
                        [safeAccount.id]: {
                            name: 'Treasury',
                            description: 'Funds',
                        },
                    },
                },
            });

            expect(workspace.aliases).toEqual([
                expect.objectContaining({
                    address: safeAccount.address,
                    network: safeAccount.network,
                    name: 'Treasury',
                    description: 'Funds',
                }),
            ]);
        });

        it('keeps the alias of an account the workspace already holds', async () => {
            const created = await workspaceService.addWorkspaceAccounts({
                urlParams: {
                    id: (
                        await workspaceService.createWorkspace({
                            body: buildBody({ accounts: [] }),
                        })
                    ).id,
                },
                body: {
                    accounts: [safeAccount],
                    details: { [safeAccount.id]: { name: 'Treasury' } },
                },
            });

            const workspace = await workspaceService.addWorkspaceAccounts({
                urlParams: { id: created.id },
                body: {
                    accounts: [safeAccount],
                    details: { [safeAccount.id]: { name: 'Renamed' } },
                },
            });

            expect(workspace.aliases).toEqual(created.aliases);
            expect(workspace.aliases?.[0]?.name).toBe('Treasury');
        });

        it('returns the stored workspace without writing when no account is new', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            const setItemSpy = jest.spyOn(Storage.prototype, 'setItem');

            await expect(
                workspaceService.addWorkspaceAccounts({
                    urlParams: { id: created.id },
                    body: { accounts: [] },
                }),
            ).resolves.toEqual(created);
            expect(setItemSpy).not.toHaveBeenCalled();

            setItemSpy.mockRestore();
        });

        it('rejects with a not-found error for an unknown workspace', async () => {
            await expect(
                workspaceService.addWorkspaceAccounts({
                    urlParams: { id: 'unknown' },
                    body: { accounts: [safeAccount] },
                }),
            ).rejects.toMatchObject({ status: 404 });
        });
    });

    describe('demo workspace registry', () => {
        const demo = {
            'aragon-demo': {
                ...buildBody({ name: 'Demo' }),
                id: 'aragon-demo',
            },
        };

        it('lists each registry apart, whatever the route', async () => {
            const persistent = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Persistent' }),
            });
            await workspaceService.activateSessionWorkspaceRegistry(
                JSON.stringify(demo),
            );
            window.history.pushState(null, '', '/workspace');

            await expect(
                workspaceService.getWorkspaceList(WorkspaceRegistryScope.DEMO),
            ).resolves.toEqual([demo['aragon-demo']]);
            await expect(
                workspaceService.getWorkspaceList(
                    WorkspaceRegistryScope.PERSISTENT,
                ),
            ).resolves.toEqual([persistent]);
        });

        it('reads and writes a demo workspace on the demo registry only', async () => {
            const persistent = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Persistent' }),
            });
            await workspaceService.activateSessionWorkspaceRegistry(
                JSON.stringify(demo),
            );
            expect(workspaceService.hasSessionWorkspace('aragon-demo')).toBe(
                true,
            );
            expect(workspaceService.hasSessionWorkspace('unknown')).toBe(false);

            await workspaceService.updateWorkspaceDetails({
                urlParams: { id: 'aragon-demo' },
                body: { ...buildBody(), name: 'Changed demo' },
            });

            await expect(
                workspaceService.getWorkspace({
                    urlParams: { id: 'aragon-demo' },
                }),
            ).resolves.toMatchObject({ name: 'Changed demo' });
            expect(getStoredWorkspaces()).toEqual({
                [persistent.id]: persistent,
            });
        });

        it('drops the demo registry once the persistent one is read', async () => {
            await workspaceService.activateSessionWorkspaceRegistry(
                JSON.stringify(demo),
            );

            await workspaceService.getWorkspaceList(
                WorkspaceRegistryScope.PERSISTENT,
            );

            expect(workspaceService.hasSessionWorkspace('aragon-demo')).toBe(
                false,
            );
            await expect(
                workspaceService.getWorkspace({
                    urlParams: { id: 'aragon-demo' },
                }),
            ).rejects.toMatchObject({ status: 404 });
        });
    });

    describe('workspace registry portability', () => {
        it('exports and restores the complete registry', async () => {
            const first = await workspaceService.createWorkspace({
                body: buildBody({ name: 'First' }),
            });
            const second = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Second' }),
            });
            const exported = await workspaceService.exportWorkspaceRegistry();

            localStorage.clear();
            await workspaceService.importWorkspaceRegistry(exported);

            // The export always carries an address book, empty for a workspace with no names.
            expect(getStoredWorkspaces()).toEqual({
                [first.id]: { ...first, aliases: [] },
                [second.id]: { ...second, aliases: [] },
            });
        });

        it('can merge an imported fixture without replacing stored workspaces', async () => {
            const existing = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Existing' }),
            });
            const fixture = {
                fixture: { ...buildBody({ name: 'Fixture' }), id: 'fixture' },
            };

            await workspaceService.importWorkspaceRegistry(
                JSON.stringify(fixture),
                true,
            );

            expect(getStoredWorkspaces()).toEqual({
                [existing.id]: existing,
                ...fixture,
            });
        });

        it('writes the persistent registry and leaves the demo one in place', async () => {
            sessionStorage.setItem(
                'aragon-session-workspaces',
                JSON.stringify({ 'aragon-demo': { id: 'aragon-demo' } }),
            );

            const imported = {
                mine: { ...buildBody({ name: 'Mine' }), id: 'mine' },
            };
            await workspaceService.importWorkspaceRegistry(
                JSON.stringify(imported),
            );

            expect(getStoredWorkspaces()).toEqual(imported);
            expect(sessionStorage.getItem('aragon-session-workspaces')).toBe(
                JSON.stringify({ 'aragon-demo': { id: 'aragon-demo' } }),
            );
        });

        it('rejects a registry using a demo ID and leaves the stored one in place', async () => {
            const existing = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Existing' }),
            });
            const registry = {
                'aragon-demo': {
                    ...buildBody({ name: 'Demo' }),
                    id: 'aragon-demo',
                },
            };

            await expect(
                workspaceService.importWorkspaceRegistry(
                    JSON.stringify(registry),
                    true,
                ),
            ).rejects.toThrow('aragon-demo');
            expect(getStoredWorkspaces()).toEqual({ [existing.id]: existing });
        });

        it('repairs links saved without a protocol, so an older export re-imports', async () => {
            // Exports before the repair kept whatever the resources input accepted, which may lack a scheme.
            const registry = {
                first: {
                    ...buildBody({ name: 'First' }),
                    id: 'first',
                    links: [{ name: 'Docs', url: 'aragon.org/docs' }],
                },
            };

            const [workspace] = await workspaceService.importWorkspaceRegistry(
                JSON.stringify(registry),
            );

            expect(workspace.links).toEqual([
                { name: 'Docs', url: 'https://aragon.org/docs' },
            ]);
        });

        it('throws the validation error on junk links instead of a TypeError', async () => {
            await expect(
                workspaceService.importWorkspaceRegistry(
                    JSON.stringify({
                        broken: {
                            ...buildBody(),
                            id: 'broken',
                            links: [null],
                        },
                    }),
                ),
            ).rejects.toThrow('not a valid workspace registry');
        });

        it('rejects malformed imports without changing stored workspaces', async () => {
            const existing = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Existing' }),
            });

            await expect(
                workspaceService.importWorkspaceRegistry(
                    JSON.stringify({
                        broken: {
                            ...buildBody(),
                            id: 'broken',
                            name: 42,
                        },
                    }),
                ),
            ).rejects.toThrow('not a valid workspace registry');
            expect(getStoredWorkspaces()).toEqual({
                [existing.id]: existing,
            });
        });

        it('deletes the stored registry entirely', async () => {
            await workspaceService.createWorkspace({ body: buildBody() });

            await workspaceService.deleteWorkspaceRegistry();

            expect(localStorage.getItem(workspaceStorageKey)).toBeNull();
            expect(
                await workspaceService.getWorkspaceList(
                    WorkspaceRegistryScope.PERSISTENT,
                ),
            ).toEqual([]);
        });
    });

    describe('getFreeWorkspaceName', () => {
        it('gives the name while it is free, else the first free numbered one, ignoring case', async () => {
            expect(workspaceService.getFreeWorkspaceName('New workspace')).toBe(
                'New workspace',
            );

            await workspaceService.createWorkspace({
                body: buildBody({ name: 'New workspace' }),
            });
            await workspaceService.createWorkspace({
                body: buildBody({ name: ' NEW WORKSPACE 2 ' }),
            });

            expect(workspaceService.getFreeWorkspaceName('New workspace')).toBe(
                'New workspace 3',
            );
        });
    });

    describe('updateWorkspaceDetails', () => {
        const details = {
            name: 'Renamed',
            description: 'New description',
            avatar: 'ipfs://QmX4q3fu1QkSfdVFUAmSUWziCmnXtitp2TVKLbrFVBcPvv',
            links: [{ name: 'Site', url: 'https://example.org' }],
        };

        it('replaces the details, keeping the ID, accounts and targets', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });

            const workspace = await workspaceService.updateWorkspaceDetails({
                urlParams: { id: created.id },
                body: details,
            });

            expect(workspace).toEqual({ ...created, ...details });
            expect(getStoredWorkspaces()).toEqual({ [created.id]: workspace });
        });

        it('refuses the name of another workspace, and keeps its own name, in another case', async () => {
            const other = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Ops' }),
            });
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });

            await expect(
                workspaceService.updateWorkspaceDetails({
                    urlParams: { id: created.id },
                    body: { ...details, name: 'ops' },
                }),
            ).rejects.toMatchObject(nameTaken);
            await expect(
                workspaceService.updateWorkspaceDetails({
                    urlParams: { id: other.id },
                    body: { ...details, name: 'OPS' },
                }),
            ).resolves.toMatchObject({ name: 'OPS' });
        });

        it('saves the other details of a workspace whose name an older registry already holds twice', async () => {
            const registry = Object.fromEntries(
                ['a', 'b'].map((id) => [
                    id,
                    { ...buildBody({ name: 'New workspace' }), id },
                ]),
            );
            await workspaceService.importWorkspaceRegistry(
                JSON.stringify(registry),
            );

            await expect(
                workspaceService.updateWorkspaceDetails({
                    urlParams: { id: 'a' },
                    body: { ...details, name: 'new workspace' },
                }),
            ).resolves.toMatchObject({ description: details.description });
            await expect(
                workspaceService.updateWorkspaceDetails({
                    urlParams: { id: 'a' },
                    body: { ...details, name: 'Ops' },
                }),
            ).resolves.toMatchObject({ name: 'Ops' });
            await expect(
                workspaceService.updateWorkspaceDetails({
                    urlParams: { id: 'b' },
                    body: { ...details, name: 'OPS' },
                }),
            ).rejects.toMatchObject(nameTaken);
        });

        it('rejects with a not-found error for an unknown workspace', async () => {
            await expect(
                workspaceService.updateWorkspaceDetails({
                    urlParams: { id: 'unknown' },
                    body: details,
                }),
            ).rejects.toMatchObject({ status: 404 });
        });
    });

    describe('removeWorkspaceAccount', () => {
        const safeAccount: IWorkspaceAccount = {
            id: 'ethereum-sepolia-0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
            type: WorkspaceAccountType.SAFE,
            address: '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
            network: Network.ETHEREUM_SEPOLIA,
        };

        it('removes the account, keeping the order of the others', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            const [daoAccount] = created.accounts;
            await workspaceService.addWorkspaceAccount({
                urlParams: { id: created.id },
                body: { account: safeAccount },
            });

            const workspace = await workspaceService.removeWorkspaceAccount({
                urlParams: { id: created.id },
                body: { accountId: daoAccount.id },
            });

            expect(workspace.accounts).toEqual([safeAccount]);
            expect(getStoredWorkspaces()).toEqual({ [created.id]: workspace });
        });

        it('keeps the alias of a removed account', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            await workspaceService.addWorkspaceAccount({
                urlParams: { id: created.id },
                body: { account: safeAccount, details: { name: 'Ops Safe' } },
            });

            const workspace = await workspaceService.removeWorkspaceAccount({
                urlParams: { id: created.id },
                body: { accountId: safeAccount.id },
            });

            expect(workspace.accounts).toEqual(created.accounts);
            expect(workspace.aliases).toEqual([
                expect.objectContaining({ name: 'Ops Safe' }),
            ]);
        });

        it('leaves the workspace unchanged for an account it does not hold', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });

            const workspace = await workspaceService.removeWorkspaceAccount({
                urlParams: { id: created.id },
                body: { accountId: safeAccount.id },
            });

            expect(workspace).toEqual(created);
        });

        it('rejects with a not-found error for an unknown workspace', async () => {
            await expect(
                workspaceService.removeWorkspaceAccount({
                    urlParams: { id: 'unknown' },
                    body: { accountId: safeAccount.id },
                }),
            ).rejects.toMatchObject({ status: 404 });
        });
    });

    describe('deleteWorkspace', () => {
        it('removes only the given workspace', async () => {
            const first = await workspaceService.createWorkspace({
                body: buildBody({ name: 'First' }),
            });
            const second = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Second' }),
            });

            await workspaceService.deleteWorkspace({
                urlParams: { id: first.id },
            });

            expect(getStoredWorkspaces()).toEqual({ [second.id]: second });
        });

        it('leaves an empty registry when the last workspace is deleted', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });

            await workspaceService.deleteWorkspace({
                urlParams: { id: created.id },
            });

            expect(getStoredWorkspaces()).toEqual({});
        });

        it('rejects with a not-found error for an unknown workspace', async () => {
            await expect(
                workspaceService.deleteWorkspace({
                    urlParams: { id: 'unknown' },
                }),
            ).rejects.toMatchObject({ status: 404 });
        });

        it('rejects a demo workspace without touching the demo registry', async () => {
            const [demoId] = Object.keys(workspaceDemoFixture);
            await workspaceService.getWorkspaceList(
                WorkspaceRegistryScope.DEMO,
            );

            await expect(
                workspaceService.deleteWorkspace({ urlParams: { id: demoId } }),
            ).rejects.toMatchObject({ status: 404 });
        });

        it('rejects with a storage error when the write fails', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            const setItemSpy = jest
                .spyOn(Storage.prototype, 'setItem')
                .mockImplementation(() => {
                    throw new Error('quota');
                });

            await expect(
                workspaceService.deleteWorkspace({
                    urlParams: { id: created.id },
                }),
            ).rejects.toMatchObject({ code: 'workspaceStorageError' });

            setItemSpy.mockRestore();
            expect(getStoredWorkspaces()).toHaveProperty(created.id);
        });
    });

    describe('workspace export', () => {
        it('exports the workspace without its ID, under a format version', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody(),
            });

            const exported = await workspaceService.exportWorkspace({
                urlParams: { id: created.id },
            });

            const { id: _id, ...workspace } = created;
            expect(JSON.parse(exported)).toEqual({
                version: 3,
                workspace: { ...workspace, aliases: [] },
            });
        });

        it('rejects with a not-found error for an unknown workspace', async () => {
            await expect(
                workspaceService.exportWorkspace({
                    urlParams: { id: 'unknown' },
                }),
            ).rejects.toMatchObject({ status: 404 });
        });
    });

    describe('workspace export round trip', () => {
        it('re-imports a workspace whose links were saved without a protocol', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody({
                    links: [{ name: 'Site', url: 'example.org' }],
                }),
            });
            const exported = await workspaceService.exportWorkspace({
                urlParams: { id: created.id },
            });
            await renameStored(created.id);

            const imported = await workspaceService.importWorkspace(exported);

            expect(imported.links).toEqual([
                { name: 'Site', url: 'https://example.org' },
            ]);
        });
    });

    describe('workspace import', () => {
        it('stores an exported workspace as a new workspace, leaving the existing one untouched', async () => {
            const existing = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            const exported = await workspaceService.exportWorkspace({
                urlParams: { id: existing.id },
            });
            const renamed = await renameStored(existing.id);

            const imported = await workspaceService.importWorkspace(exported);

            expect(imported).toEqual({
                ...existing,
                aliases: [],
                id: expect.stringMatching(uuidPattern),
            });
            expect(imported.id).not.toEqual(existing.id);
            expect(getStoredWorkspaces()).toEqual({
                [existing.id]: renamed,
                [imported.id]: imported,
            });
        });

        it('refuses a workspace whose name looks like one of yours, with a Cyrillic "а"', async () => {
            const existing = await workspaceService.createWorkspace({
                body: buildBody({ name: 'M\u0430in' }),
            });
            const exported = await workspaceService.exportWorkspace({
                urlParams: { id: existing.id },
            });
            localStorage.clear();
            const main = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Main' }),
            });

            await expect(
                workspaceService.importWorkspace(exported),
            ).rejects.toMatchObject(nameTaken);
            expect(Object.keys(getStoredWorkspaces())).toEqual([main.id]);
        });

        it('refuses a workspace whose name hides a zero-width space, as no valid name holds one', async () => {
            const main = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Main' }),
            });
            const exported = await workspaceService.exportWorkspace({
                urlParams: { id: main.id },
            });
            const lookAlike = exported.replace('"Main"', '"Ma\\u200Bin"');
            expect(lookAlike).not.toEqual(exported);

            await expect(
                workspaceService.importWorkspace(lookAlike),
            ).rejects.toThrow();
            expect(Object.keys(getStoredWorkspaces())).toEqual([main.id]);
        });

        it('refuses a workspace whose name one of yours has, ignoring case, and stores nothing', async () => {
            const existing = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Ops' }),
            });
            const exported = await workspaceService.exportWorkspace({
                urlParams: { id: existing.id },
            });
            await workspaceService.updateWorkspaceDetails({
                urlParams: { id: existing.id },
                body: { name: 'ops', description: '', avatar: null, links: [] },
            });

            await expect(
                workspaceService.importWorkspace(exported),
            ).rejects.toMatchObject(nameTaken);
            expect(Object.keys(getStoredWorkspaces())).toEqual([existing.id]);
        });

        it('stores the workspace on local storage, leaving the demo registry in place', async () => {
            await workspaceService.activateSessionWorkspaceRegistry(
                JSON.stringify({
                    'aragon-demo': {
                        ...buildBody({ name: 'Demo' }),
                        id: 'aragon-demo',
                    },
                }),
            );

            const imported = await workspaceService.importWorkspace(
                JSON.stringify({ version: 3, workspace: buildBody() }),
            );

            expect(getStoredWorkspaces()).toEqual({ [imported.id]: imported });
            expect(workspaceService.hasSessionWorkspace(imported.id)).toBe(
                false,
            );
            expect(workspaceService.hasSessionWorkspace('aragon-demo')).toBe(
                true,
            );
        });

        it.each([
            ['invalid JSON', '{'],
            [
                'an unknown version',
                JSON.stringify({ version: 4, workspace: buildBody() }),
            ],
            [
                'a version 1 file',
                JSON.stringify({ version: 1, workspace: buildBody() }),
            ],
            [
                'a version 2 file',
                JSON.stringify({
                    version: 2,
                    workspace: { ...buildBody(), aliases: [] },
                }),
            ],
            [
                'an account with a metadata key',
                JSON.stringify({
                    version: 3,
                    workspace: buildBody({
                        accounts: [
                            {
                                ...buildBody().accounts[0],
                                metadata: { name: 'Treasury' },
                            } as IWorkspaceAccount,
                        ],
                    }),
                }),
            ],
            [
                'an account on a sentinel address',
                JSON.stringify({
                    version: 3,
                    workspace: buildBody({
                        accounts: [
                            {
                                id: `${Network.ETHEREUM_SEPOLIA}-${getAddress(ANY_ADDR)}`,
                                type: WorkspaceAccountType.SAFE,
                                address: getAddress(ANY_ADDR),
                                network: Network.ETHEREUM_SEPOLIA,
                            },
                        ],
                    }),
                }),
            ],
            [
                'a workspace registry',
                JSON.stringify({ first: { ...buildBody(), id: 'first' } }),
            ],
            [
                'an account whose metadata URI is not a string',
                JSON.stringify({
                    version: 3,
                    workspace: buildBody({
                        accounts: [
                            {
                                ...buildBody().accounts[0],
                                metadataUri: 42 as unknown as string,
                            },
                        ],
                    }),
                }),
            ],
            [
                'an invalid account',
                JSON.stringify({
                    version: 3,
                    workspace: buildBody({
                        accounts: [
                            {
                                id: 'ethereum-sepolia-0x123',
                                type: WorkspaceAccountType.DAO,
                                address: '0x123',
                                network: Network.ETHEREUM_SEPOLIA,
                            },
                        ],
                    }),
                }),
            ],
        ])('rejects %s without storing anything', async (_, rawExport) => {
            const existing = await workspaceService.createWorkspace({
                body: buildBody({ name: 'Existing' }),
            });

            await expect(
                workspaceService.importWorkspace(rawExport),
            ).rejects.toThrow();
            expect(getStoredWorkspaces()).toEqual({ [existing.id]: existing });
        });
    });
    describe('address book', () => {
        const lower = '0xd8da6bf26964af9d7eed9e03e53415d37aa96045';
        const checksum = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
        const wrongChecksum = '0xD8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
        const alias = (override?: Record<string, unknown>) => ({
            address: lower,
            name: 'Treasury',
            network: null,
            updatedAt: 1,
            ...override,
        });
        const workspaceFile = (aliases: unknown, version = 3) =>
            JSON.stringify({
                version,
                workspace: {
                    ...buildBody(),
                    ...(aliases === undefined ? {} : { aliases }),
                },
            });
        const registryOf = (count: number, aliases: unknown[] = []) =>
            JSON.stringify(
                Object.fromEntries(
                    Array.from({ length: count }, (_, i) => [
                        `ws-${i}`,
                        { ...buildBody(), id: `ws-${i}`, aliases },
                    ]),
                ),
            );

        it('saves a name, edits the same address and network, and keeps a bound name apart', async () => {
            const { id } = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            const urlParams = { id };
            await workspaceService.upsertWorkspaceAlias({
                urlParams,
                body: { address: lower, name: 'Treasury', network: null },
            });
            await workspaceService.upsertWorkspaceAlias({
                urlParams,
                body: { address: checksum, name: 'Vault', network: null },
            });
            const workspace = await workspaceService.upsertWorkspaceAlias({
                urlParams,
                body: {
                    address: lower,
                    name: 'Base Safe',
                    network: Network.BASE_MAINNET,
                },
            });

            expect(workspace.aliases).toHaveLength(2);
            expect(
                workspace.aliases?.map((a) => [a.address, a.name, a.network]),
            ).toEqual([
                [checksum, 'Vault', null],
                [checksum, 'Base Safe', Network.BASE_MAINNET],
            ]);
        });

        it('removes a name by address and network', async () => {
            const { id } = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            await workspaceService.upsertWorkspaceAlias({
                urlParams: { id },
                body: { address: lower, name: 'Treasury', network: null },
            });
            const workspace = await workspaceService.removeWorkspaceAlias({
                urlParams: { id },
                body: { address: checksum, network: null },
            });

            expect(workspace.aliases).toEqual([]);
        });

        it('rejects a wrong checksum on write and a missing workspace', async () => {
            const { id } = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            await expect(
                workspaceService.upsertWorkspaceAlias({
                    urlParams: { id },
                    body: {
                        address: wrongChecksum,
                        name: 'Treasury',
                        network: null,
                    },
                }),
            ).rejects.toThrow();
            await expect(
                workspaceService.upsertWorkspaceAlias({
                    urlParams: { id: 'unknown' },
                    body: { address: lower, name: 'Treasury', network: null },
                }),
            ).rejects.toMatchObject({ status: 404 });
        });

        it('leaves storage unchanged when the write fails', async () => {
            const { id } = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            const before = localStorage.getItem(workspaceStorageKey);
            const setItem = jest
                .spyOn(Storage.prototype, 'setItem')
                .mockImplementation(() => {
                    throw new Error('QuotaExceededError');
                });

            await expect(
                workspaceService.upsertWorkspaceAlias({
                    urlParams: { id },
                    body: { address: lower, name: 'Treasury', network: null },
                }),
            ).rejects.toMatchObject({ code: 'workspaceStorageError' });
            setItem.mockRestore();

            expect(localStorage.getItem(workspaceStorageKey)).toBe(before);
        });

        it('exports version 3 with the names, their network and details, and imports them back', async () => {
            const { id } = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            const details = {
                description: 'Pays the grants',
                avatar: 'ipfs://QmX4q3fu1QkSfdVFUAmSUWziCmnXtitp2TVKLbrFVBcPvv',
                links: [{ name: 'Site', url: 'https://aragon.org' }],
            };
            await workspaceService.upsertWorkspaceAlias({
                urlParams: { id },
                body: {
                    address: lower,
                    name: 'Base Safe',
                    network: Network.BASE_MAINNET,
                    ...details,
                },
            });
            const exported = await workspaceService.exportWorkspace({
                urlParams: { id },
            });
            expect(JSON.parse(exported).version).toBe(3);
            await renameStored(id);

            const imported = await workspaceService.importWorkspace(exported);

            expect(imported.id).not.toBe(id);
            expect(imported.aliases).toEqual([
                expect.objectContaining({
                    address: checksum,
                    name: 'Base Safe',
                    network: Network.BASE_MAINNET,
                    ...details,
                }),
            ]);
        });

        it('keeps one name of a file that names the same address and network twice', async () => {
            const imported = await workspaceService.importWorkspace(
                workspaceFile([alias(), alias({ name: 'Other' })]),
            );
            expect(imported.aliases).toEqual([
                expect.objectContaining({ name: 'Other' }),
            ]);
        });

        it.each([
            ['a name over 128 characters', { name: 'a'.repeat(129) }],
            ['a control character in its name', { name: 'Team\u0007' }],
            ['a direction character in its name', { name: 'Team\u202E' }],
            ['an empty name', { name: '' }],
            ['a name of spaces only', { name: '   ' }],
            ['a name that looks like an address', { name: '0xd8dA…6045' }],
            [
                'an avatar that is not an IPFS URI',
                { avatar: 'https://x.org/a.png' },
            ],
            [
                'more than 10 links',
                {
                    links: Array.from({ length: 11 }, (_, i) => ({
                        name: `Site ${i.toString()}`,
                        url: `https://site${i.toString()}.org`,
                    })),
                },
            ],
        ])(
            'refuses a workspace with %s, on import and on every write',
            async (_name, fields) => {
                await expect(
                    workspaceService.importWorkspace(
                        JSON.stringify({
                            version: 3,
                            workspace: buildBody(fields),
                        }),
                    ),
                ).rejects.toThrow();
                await expect(
                    workspaceService.createWorkspace({
                        body: buildBody(fields),
                    }),
                ).rejects.toThrow();
                const { id } = await workspaceService.createWorkspace({
                    body: buildBody(),
                });
                await expect(
                    workspaceService.updateWorkspaceDetails({
                        urlParams: { id },
                        body: { ...buildBody(), ...fields },
                    }),
                ).rejects.toThrow();
            },
        );

        it('saves the links of a workspace with their protocol, as they are checked', async () => {
            const created = await workspaceService.createWorkspace({
                body: buildBody({ links: [{ name: 'Site', url: 'site.org' }] }),
            });
            expect(created.links).toEqual([
                { name: 'Site', url: 'https://site.org' },
            ]);
        });

        it('loads the demo workspaces within the same bounds', async () => {
            await expect(
                workspaceService.activateSessionWorkspaceRegistry(
                    JSON.stringify(workspaceDemoFixture),
                ),
            ).resolves.toBeUndefined();
        });

        it('loads a stored workspace with no aliases as an empty book', async () => {
            const { id } = await workspaceService.createWorkspace({
                body: buildBody(),
            });
            expect(
                (await workspaceService.getWorkspace({ urlParams: { id } }))
                    .aliases ?? [],
            ).toEqual([]);
        });

        it.each([
            ['an unknown network', [alias({ network: 'nope' })]],
            ['a wrong checksum', [alias({ address: wrongChecksum })]],
            ['an unknown key', [alias({ extra: true })]],
            [
                'more than 500 aliases',
                Array.from({ length: 501 }, (_, i) =>
                    alias({
                        address: `0x${(i + 0x1_00).toString(16).padStart(40, '0')}`,
                    }),
                ),
            ],
        ])('rejects a workspace file with %s', async (_name, aliases) => {
            await expect(
                workspaceService.importWorkspace(workspaceFile(aliases)),
            ).rejects.toThrow();
            expect(localStorage.getItem(workspaceStorageKey)).toBeNull();
        });

        it('checks a file size of 1 MB before parsing it', async () => {
            const parse = jest.spyOn(JSON, 'parse');
            const big = ' '.repeat(1_000_001);

            await expect(workspaceService.importWorkspace(big)).rejects.toThrow(
                /too large/i,
            );
            await expect(
                workspaceService.importWorkspaceRegistry(big),
            ).rejects.toThrow(/too large/i);
            expect(parse).not.toHaveBeenCalled();
            parse.mockRestore();
        });

        // jsdom files cannot be read as text: a stand-in with the two members the service uses.
        const buildFile = (size: number) =>
            ({
                size,
                text: jest.fn().mockResolvedValue('{"version":2}'),
            }) as unknown as File;

        it('refuses a file over 1 MB before reading it', async () => {
            const file = buildFile(1_000_001);

            await expect(workspaceService.readImportFile(file)).rejects.toThrow(
                /too large/i,
            );
            expect(file.text).not.toHaveBeenCalled();
        });

        it('reads a file within the limit', async () => {
            await expect(
                workspaceService.readImportFile(buildFile(1_000_000)),
            ).resolves.toBe('{"version":2}');
        });

        it('caps the registry at 100 workspaces and 5,000 aliases', async () => {
            await expect(
                workspaceService.importWorkspaceRegistry(registryOf(101)),
            ).rejects.toThrow();
            const aliases = Array.from({ length: 100 }, (_, i) =>
                alias({
                    address: `0x${(i + 0x1_00).toString(16).padStart(40, '0')}`,
                }),
            );
            await expect(
                workspaceService.importWorkspaceRegistry(
                    registryOf(51, aliases),
                ),
            ).rejects.toThrow();
            await expect(
                workspaceService.importWorkspaceRegistry(
                    registryOf(50, aliases),
                ),
            ).resolves.toHaveLength(50);
        });

        it('caps the time of an imported name at the import time', async () => {
            const future = Date.now() + 10 ** 9;
            const imported = await workspaceService.importWorkspace(
                workspaceFile([alias({ updatedAt: future })]),
            );

            expect(imported.aliases?.[0].updatedAt).toBeLessThanOrEqual(
                Date.now(),
            );
        });

        it('changes nothing for __proto__ and constructor workspace ids', async () => {
            const registry = `{"__proto__": ${JSON.stringify({ ...buildBody(), id: '__proto__' })}}`;

            await expect(
                workspaceService.importWorkspaceRegistry(registry),
            ).rejects.toThrow();
            expect(({} as Record<string, unknown>).name).toBeUndefined();
            expect(localStorage.getItem(workspaceStorageKey)).toBeNull();
        });

        it('keeps the names of a registry round trip with their network', async () => {
            const aliases = [alias({ network: Network.BASE_MAINNET })];
            await workspaceService.importWorkspaceRegistry(
                registryOf(1, aliases),
            );
            const exported = JSON.parse(
                await workspaceService.exportWorkspaceRegistry(),
            );

            expect(exported['ws-0'].aliases[0]).toMatchObject({
                address: checksum,
                network: Network.BASE_MAINNET,
            });
        });
    });
});
