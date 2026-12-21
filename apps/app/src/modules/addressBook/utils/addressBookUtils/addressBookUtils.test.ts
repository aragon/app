import { addressEntryKey } from '@aragon/gov-ui-kit';
import { zeroAddress } from 'viem';
import {
    ALLOW_FLAG,
    ANY_ADDR,
} from '@/modules/settings/constants/permissionSentinels';
import {
    type IWorkspace,
    type IWorkspaceAlias,
    WorkspaceAccountType,
} from '@/modules/workspace/api/workspaceService';
import { Network } from '@/shared/api/daoService';
import { addressBookUtils, type IEntityName } from './addressBookUtils';

describe('addressBookUtils.buildEntries', () => {
    const a = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
    const b = '0x1111111111111111111111111111111111111111';
    const c = '0x2222222222222222222222222222222222222222';
    const baseId = 8453;

    const alias = (override?: Partial<IWorkspaceAlias>): IWorkspaceAlias => ({
        address: a,
        name: 'Treasury',
        network: null,
        updatedAt: 1,
        ...override,
    });
    const workspace = (
        id: string,
        override?: Partial<IWorkspace>,
    ): IWorkspace => ({
        id,
        name: `Workspace ${id}`,
        description: '',
        avatar: null,
        links: [],
        accounts: [],
        targets: [],
        aliases: [],
        ...override,
    });
    const build = (
        workspaces: IWorkspace[],
        currentId = 'current',
        entityNames: IEntityName[] = [],
    ) => addressBookUtils.buildEntries(workspaces, currentId, entityNames);

    it('maps an own name to a workspace entry for all networks, and a bound one to its network', () => {
        const entries = build([
            workspace('current', {
                aliases: [
                    alias(),
                    alias({
                        address: b,
                        name: 'Base Safe',
                        network: Network.BASE_MAINNET,
                    }),
                ],
            }),
        ]);

        // The open workspace's name is the source line of its own names.
        expect(entries.get(addressEntryKey(a, 0))).toEqual([
            {
                label: 'Treasury',
                source: 'workspace',
                sourceLabel: 'Workspace current',
            },
        ]);
        expect(entries.get(addressEntryKey(b, baseId))).toEqual([
            {
                label: 'Base Safe',
                source: 'workspace',
                sourceLabel: 'Workspace current',
            },
        ]);
    });

    it('names no address from the account list: the name of an account is its alias', () => {
        const entries = build([
            workspace('current', {
                accounts: [
                    {
                        id: `${Network.BASE_MAINNET}-${b}`,
                        type: WorkspaceAccountType.SAFE,
                        address: b,
                        network: Network.BASE_MAINNET,
                    },
                ],
            }),
        ]);

        expect(entries.size).toBe(0);
    });

    it('names addresses from other workspaces with the workspace name', () => {
        const entries = build([
            workspace('current'),
            workspace('other', {
                name: 'Workspace C',
                aliases: [alias({ name: 'Theirs' })],
            }),
        ]);

        expect(entries.get(addressEntryKey(a, 0))).toEqual([
            {
                label: 'Theirs',
                source: 'other-workspace',
                sourceLabel: 'Workspace C',
            },
        ]);
    });

    it('keeps every name of a key: own, then other workspaces', () => {
        const other = workspace('other', {
            aliases: [alias({ name: 'Theirs', network: Network.BASE_MAINNET })],
        });

        const names = build([
            workspace('current', {
                aliases: [
                    alias({ name: 'Mine', network: Network.BASE_MAINNET }),
                ],
            }),
            other,
        ]).get(addressEntryKey(a, baseId));

        expect(names?.map(({ label, source }) => `${label}:${source}`)).toEqual(
            ['Mine:workspace', 'Theirs:other-workspace'],
        );
    });

    it('orders other workspaces the most recently updated first, ties by workspace id', () => {
        const mk = (id: string, updatedAt: number) =>
            workspace(id, { aliases: [alias({ name: id, updatedAt })] });
        // The current workspace, the first of the registry, names nothing here.
        const labels = (workspaces: IWorkspace[]) =>
            build([workspace('current'), ...workspaces])
                .get(addressEntryKey(a, 0))
                ?.map(({ label }) => label);

        expect(labels([mk('b', 5), mk('a', 9), mk('c', 1)])).toEqual([
            'a',
            'b',
            'c',
        ]);
        expect(labels([mk('c', 5), mk('b', 5)])).toEqual(['b', 'c']);
        expect(labels([mk('b', 5), mk('c', 5)])).toEqual(['b', 'c']);
    });

    it('checks every stored name each time, own, account and imported', () => {
        const entries = build([
            workspace('current', {
                aliases: [
                    alias({ name: 'Official Treasury' }),
                    alias({ address: b, name: 'treasury.eth' }),
                    alias({ address: c, name: 'Vault 0x123456' }),
                ],
            }),
            workspace('other', {
                aliases: [alias({ name: 'Official Treasury' })],
            }),
        ]);

        expect(entries.size).toBe(0);
    });

    it('keeps an 0x prefix name for the kit to warn about', () => {
        const entries = build([
            workspace('current', { aliases: [alias({ name: '0xDAO' })] }),
        ]);

        expect(entries.get(addressKey())?.[0]?.label).toBe('0xDAO');
    });

    it('leaves out an alias whose network is no longer known, and keeps loading', () => {
        const entries = build([
            workspace('current', {
                aliases: [
                    alias({ network: 'removed-network' as Network }),
                    alias({ address: b, name: 'Kept' }),
                ],
            }),
        ]);

        expect(entries.size).toBe(1);
        expect(entries.get(addressEntryKey(b, 0))?.[0]?.label).toBe('Kept');
    });

    it('names no sentinel, even one stored before or planted in the storage', () => {
        const entries = build([
            workspace('current', {
                aliases: [
                    alias({ address: zeroAddress, name: 'Burn' }),
                    alias({ address: ANY_ADDR, name: 'Everyone' }),
                    alias({ address: ALLOW_FLAG.toUpperCase(), name: 'Flag' }),
                    alias({ address: b, name: 'Kept' }),
                ],
            }),
            workspace('other', {
                aliases: [alias({ address: ANY_ADDR, name: 'Theirs' })],
            }),
        ]);

        expect([...entries.keys()]).toEqual([addressEntryKey(b, 0)]);
    });

    it('does not turn an alias with no network field into an all-networks name', () => {
        const { network: _network, ...noNetwork } = alias();
        const entries = build([
            workspace('current', {
                aliases: [noNetwork as unknown as IWorkspaceAlias],
            }),
        ]);

        expect(entries.size).toBe(0);
    });

    it('tolerates workspaces stored with no or broken aliases', () => {
        const broken = {
            ...workspace('x'),
            aliases: 'nope' as unknown as IWorkspaceAlias[],
        };
        const missing = { ...workspace('y'), aliases: undefined };
        const junk = workspace('z', {
            aliases: [null, { name: 1 }] as unknown as IWorkspaceAlias[],
        });

        expect(build([broken, missing, junk]).size).toBe(0);
    });

    it('uses the default workspace, the first of the registry, as the current one when the URL names none or an unknown one', () => {
        const workspaces = [
            workspace('z', {
                name: 'Zeta',
                aliases: [alias({ name: 'Zeta name' })],
            }),
            workspace('a', {
                name: 'Alpha',
                aliases: [alias({ name: 'Alpha name' })],
            }),
        ];

        for (const id of [undefined, 'missing']) {
            const names = build(workspaces, id).get(addressEntryKey(a, 0));
            expect(names?.[0]).toEqual({
                label: 'Zeta name',
                source: 'workspace',
                sourceLabel: 'Zeta',
            });
        }
    });

    it('prefers the workspace the URL names over the default one', () => {
        const workspaces = [
            workspace('z', {
                name: 'Zeta',
                aliases: [alias({ name: 'Zeta name' })],
            }),
            workspace('a', {
                name: 'Alpha',
                aliases: [alias({ name: 'Alpha name' })],
            }),
        ];

        expect(
            build(workspaces, 'a').get(addressEntryKey(a, 0))?.[0]?.label,
        ).toBe('Alpha name');
    });

    it('adds the names of DAOs and plugins after the workspace names, each on its own network', () => {
        const entries = build(
            [
                workspace('current', {
                    aliases: [
                        alias({ name: 'Mine', network: Network.BASE_MAINNET }),
                    ],
                }),
            ],
            'current',
            [
                {
                    address: a,
                    network: Network.BASE_MAINNET,
                    name: 'Lido DAO',
                },
                {
                    address: b,
                    network: Network.BASE_MAINNET,
                    name: '  ',
                },
            ],
        );

        expect(entries.get(addressEntryKey(a, baseId))).toEqual([
            {
                label: 'Mine',
                source: 'workspace',
                sourceLabel: 'Workspace current',
            },
            {
                label: 'Lido DAO',
                source: 'dao',
            },
        ]);
        expect(entries.has(addressEntryKey(b, baseId))).toBe(false);
    });

    function addressKey() {
        return addressEntryKey(a, 0);
    }
});

describe('addressBookUtils.buildPickerGroups', () => {
    const a = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
    const b = '0x1111111111111111111111111111111111111111';
    const c = '0x2222222222222222222222222222222222222222';

    const alias = (override?: Partial<IWorkspaceAlias>): IWorkspaceAlias => ({
        address: a,
        name: 'Treasury',
        network: null,
        updatedAt: 1,
        ...override,
    });
    const workspace = (id: string, aliases: unknown[] = []): IWorkspace =>
        ({
            id,
            name: `Workspace ${id}`,
            description: '',
            avatar: null,
            links: [],
            accounts: [],
            targets: [],
            aliases,
        }) as IWorkspace;

    it('lists the current workspace first, then the others in registry order, each A–Z', () => {
        const groups = addressBookUtils.buildPickerGroups(
            [
                workspace('1', [alias({ address: c, name: 'Zed' })]),
                workspace('2', [
                    alias({ address: b, name: 'Ops' }),
                    alias({ address: a, name: 'Alpha' }),
                ]),
                workspace('3', [alias({ name: 'Other' })]),
            ],
            '2',
        );

        expect(
            groups.map(({ id, isCurrent, rows }) => ({
                id,
                isCurrent,
                addresses: rows.map((row) => row.address),
            })),
        ).toEqual([
            { id: '2', isCurrent: true, addresses: [a, b] },
            { id: '1', isCurrent: false, addresses: [c] },
            { id: '3', isCurrent: false, addresses: [a] },
        ]);
    });

    it('gives each row the chain id of its network, 0 for all networks', () => {
        const [group] = addressBookUtils.buildPickerGroups([
            workspace('1', [
                alias({ name: 'All' }),
                alias({
                    address: b,
                    name: 'Base',
                    network: Network.BASE_MAINNET,
                }),
            ]),
        ]);

        expect(group?.rows).toEqual([
            { address: a, chainId: 0 },
            { address: b, chainId: 8453 },
        ]);
    });

    it('leaves out sentinels, names that fail the rules, unknown networks and garbage', () => {
        const [group] = addressBookUtils.buildPickerGroups([
            workspace('1', [
                alias({ address: zeroAddress, name: 'Zero' }),
                alias({ address: ANY_ADDR, name: 'Anyone' }),
                alias({ address: ALLOW_FLAG, name: 'Allow' }),
                alias({ address: b, name: '0x1111 fake' }),
                alias({
                    address: c,
                    name: 'Lost',
                    network: 'unknown' as Network,
                }),
                { address: 42, name: 'Bad' },
                null,
                alias({ name: 'Kept' }),
            ]),
        ]);

        expect(group?.rows).toEqual([{ address: a, chainId: 0 }]);
    });

    // The field filters by network and by what is typed before it caps the list: a name past any cut could not be found.
    it('gives every name of a workspace, however many', () => {
        const count = 250;
        // Past the reserved addresses (the zero address, OSx's flags), which are never listed.
        const first = 0x10_00;
        const many = Array.from({ length: count }, (_, index) =>
            alias({
                address: `0x${(index + first).toString(16).padStart(40, '0')}`,
                name: `Name ${index.toString().padStart(3, '0')}`,
            }),
        );
        const [group] = addressBookUtils.buildPickerGroups([
            workspace('1', many),
        ]);

        expect(group?.rows).toHaveLength(count);
        expect(group?.rows[0]?.address).toEqual(
            `0x${first.toString(16).padStart(40, '0')}`,
        );
    });

    it('lists nothing without workspaces', () => {
        expect(addressBookUtils.buildPickerGroups([])).toEqual([]);
    });
});
