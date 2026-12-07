import { Network } from '@/shared/api/daoService';
import { workspaceAliasUtils } from './workspaceAliasUtils';

describe('workspaceAliasUtils', () => {
    const lower = '0xd8da6bf26964af9d7eed9e03e53415d37aa96045';
    const checksum = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
    const wrongChecksum = '0xD8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
    const now = 1_700_000_000_000;
    // The zero address, ALLOW_FLAG and ANY_ADDR: never named.
    const sentinels = [
        '0x0000000000000000000000000000000000000000',
        '0x0000000000000000000000000000000000000002',
        '0xffffffffffffffffffffffffffffffffffffffff',
    ];

    const raw = (alias?: Record<string, unknown>) => ({
        address: lower,
        name: 'Treasury',
        network: null,
        updatedAt: now - 1000,
        ...alias,
    });

    describe('parse', () => {
        it('rebuilds the records from known fields and checksums the address', () => {
            expect(workspaceAliasUtils.parse([raw()], now)).toEqual([
                {
                    address: checksum,
                    name: 'Treasury',
                    network: null,
                    updatedAt: now - 1000,
                },
            ]);
        });

        it('rejects unknown keys', () => {
            expect(() =>
                workspaceAliasUtils.parse([raw({ extra: 1 })], now),
            ).toThrow();
            const withProto = JSON.parse(
                `{"__proto__": {"polluted": 1}, "address": "${lower}", "name": "a", "network": null, "updatedAt": 1}`,
            );
            expect(() => workspaceAliasUtils.parse([withProto], now)).toThrow();
            expect(({} as Record<string, unknown>).polluted).toBeUndefined();
        });

        it.each([
            ['not an array', {}],
            ['a record that is not an object', ['x']],
            ['a wrong checksum', [raw({ address: wrongChecksum })]],
            ['not an address', [raw({ address: '0x123' })]],
            ['a name that is not a string', [raw({ name: 1 })]],
            ['a name that is too long', [raw({ name: 'a'.repeat(201) })]],
            ['an unknown network', [raw({ network: 'not-a-network' })]],
            ['a network that is not a string or null', [raw({ network: 1 })]],
            ['a time that is not a number', [raw({ updatedAt: '1' })]],
            ['a negative time', [raw({ updatedAt: -1 })]],
        ])('rejects %s', (_name, value) => {
            expect(() => workspaceAliasUtils.parse(value, now)).toThrow();
        });

        it.each(sentinels)(
            'refuses to import a name for the sentinel %s, in any case',
            (address) => {
                expect(() =>
                    workspaceAliasUtils.parse([raw({ address })], now),
                ).toThrow('A sentinel address cannot be named.');
                // An upper-case form is refused too, as a sentinel or as a wrong checksum.
                expect(() =>
                    workspaceAliasUtils.parse(
                        [
                            raw({
                                address: `0x${address.slice(2).toUpperCase()}`,
                            }),
                        ],
                        now,
                    ),
                ).toThrow();
            },
        );

        it('keeps one name per address and network: the newer, or the later one on a tie', () => {
            const newer = workspaceAliasUtils.parse(
                [
                    raw({ name: 'New', updatedAt: now - 10 }),
                    raw({
                        address: checksum,
                        name: 'Old',
                        updatedAt: now - 20,
                    }),
                ],
                now,
            );
            expect(newer).toEqual([expect.objectContaining({ name: 'New' })]);
            const tie = workspaceAliasUtils.parse(
                [raw({ name: 'First' }), raw({ name: 'Second' })],
                now,
            );
            expect(tie).toEqual([expect.objectContaining({ name: 'Second' })]);
        });

        it('keeps a name and a network-bound name for one address', () => {
            const aliases = workspaceAliasUtils.parse(
                [raw(), raw({ network: Network.BASE_MAINNET, name: 'Base' })],
                now,
            );
            expect(aliases).toHaveLength(2);
        });

        it('keeps names that fail the name rules: they are checked when the address book is built', () => {
            expect(
                workspaceAliasUtils.parse(
                    [raw({ name: 'Official Treasury' })],
                    now,
                ),
            ).toHaveLength(1);
        });

        it('caps the time at the import time', () => {
            expect(
                workspaceAliasUtils.parse(
                    [raw({ updatedAt: now + 99_999 })],
                    now,
                )[0].updatedAt,
            ).toBe(now);
        });

        it('rejects more than 500 aliases in a workspace', () => {
            const many = (count: number) =>
                Array.from({ length: count }, (_, i) =>
                    raw({
                        address: `0x${(i + 0x1_00).toString(16).padStart(40, '0')}`,
                    }),
                );
            expect(workspaceAliasUtils.parse(many(500), now)).toHaveLength(500);
            expect(() => workspaceAliasUtils.parse(many(501), now)).toThrow();
        });
    });

    describe('details', () => {
        const avatar = 'ipfs://QmX4q3fu1QkSfdVFUAmSUWziCmnXtitp2TVKLbrFVBcPvv';
        const details = {
            description: 'Pays the grants',
            avatar,
            links: [{ name: 'Site', url: 'https://aragon.org' }],
        };
        const link = (override?: Record<string, unknown>) => ({
            name: 'Site',
            url: 'https://aragon.org',
            ...override,
        });

        it('reads the description, avatar and links of a record', () => {
            expect(workspaceAliasUtils.parse([raw(details)], now)).toEqual([
                expect.objectContaining({ address: checksum, ...details }),
            ]);
        });

        it('accepts a CIDv1 avatar', () => {
            const cidV1 = `ipfs://b${'a'.repeat(58)}`;
            expect(
                workspaceAliasUtils.parse([raw({ avatar: cidV1 })], now)[0]
                    .avatar,
            ).toBe(cidV1);
        });

        it.each([
            [
                'a link that is not http or https',
                { links: [link({ url: 'javascript:alert(1)' })] },
            ],
            [
                'more than 10 links',
                { links: Array.from({ length: 11 }, () => link()) },
            ],
            [
                'a link name over 128 characters',
                { links: [link({ name: 'a'.repeat(129) })] },
            ],
            [
                'a link URL over 2048 characters',
                { links: [link({ url: `https://a.org/${'a'.repeat(2048)}` })] },
            ],
            ['a link with an unknown key', { links: [link({ extra: 1 })] }],
            [
                'a description over 480 characters',
                { description: 'a'.repeat(481) },
            ],
            [
                'an avatar that is a web URL',
                { avatar: 'https://example.org/a.png' },
            ],
            ['an avatar that is not a CID', { avatar: 'ipfs://notacid' }],
        ])('rejects %s, on import and on write', (_, bad) => {
            expect(() => workspaceAliasUtils.parse([raw(bad)], now)).toThrow();
            expect(() =>
                workspaceAliasUtils.upsert(
                    [],
                    { address: lower, name: 'Treasury', network: null, ...bad },
                    now,
                ),
            ).toThrow();
        });

        it('saves exactly the details given: the form sends them all, so an emptied one is removed', () => {
            const [stored] = workspaceAliasUtils.upsert(
                [],
                { address: lower, name: 'Treasury', network: null, ...details },
                now,
            );
            const [renamed] = workspaceAliasUtils.upsert(
                [stored],
                { address: lower, name: 'Vault', network: null },
                now + 1,
            );
            expect(renamed).toEqual({
                address: checksum,
                name: 'Vault',
                network: null,
                updatedAt: now + 1,
            });
        });
    });

    describe('find', () => {
        const all = {
            address: checksum,
            name: 'All',
            network: null,
            updatedAt: now,
        };
        const base = { ...all, name: 'Base', network: Network.BASE_MAINNET };

        it('prefers the name for the network, else the one for all networks', () => {
            expect(
                workspaceAliasUtils.find(
                    [all, base],
                    lower,
                    Network.BASE_MAINNET,
                ),
            ).toBe(base);
            expect(
                workspaceAliasUtils.find(
                    [all, base],
                    lower,
                    Network.ETHEREUM_MAINNET,
                ),
            ).toBe(all);
            expect(workspaceAliasUtils.find([base], lower)).toBeUndefined();
        });

        it('takes only the name for the network when exact', () => {
            const options = { exact: true };
            expect(
                workspaceAliasUtils.find(
                    [all, base],
                    lower,
                    Network.BASE_MAINNET,
                    options,
                ),
            ).toBe(base);
            expect(
                workspaceAliasUtils.find(
                    [all, base],
                    lower,
                    Network.ETHEREUM_MAINNET,
                    options,
                ),
            ).toBeUndefined();
        });
    });

    describe('addAccount', () => {
        const account = { address: lower, network: Network.BASE_MAINNET };

        it('saves the name of an account as the alias of its address, on its network', () => {
            expect(
                workspaceAliasUtils.addAccount([], account, {
                    name: 'Ops Safe',
                }),
            ).toEqual([
                expect.objectContaining({
                    address: checksum,
                    name: 'Ops Safe',
                    network: Network.BASE_MAINNET,
                }),
            ]);
            expect(workspaceAliasUtils.addAccount([], account)).toEqual([]);
        });

        it('keeps the name you already saved for the address on that network', () => {
            const [saved] = workspaceAliasUtils.addAccount([], account, {
                name: 'Treasury',
            });
            expect(
                workspaceAliasUtils.addAccount([saved], account, {
                    name: 'Ops Safe',
                }),
            ).toEqual([saved]);
        });

        it('saves over a stored name that breaks the rules: it is not in the address book', () => {
            const broken = {
                address: checksum,
                name: 'Trea\u200Bsury',
                network: Network.BASE_MAINNET,
                updatedAt: now,
            };
            expect(
                workspaceAliasUtils.addAccount([broken], account, {
                    name: 'Ops Safe',
                }),
            ).toEqual([expect.objectContaining({ name: 'Ops Safe' })]);
        });

        it('refuses a named account when the workspace holds 500 names', () => {
            const aliases = Array.from({ length: 500 }, (_, i) => ({
                address: `0x${(i + 1).toString(16).padStart(40, '0')}`,
                name: 'a',
                network: null,
                updatedAt: now,
            }));
            expect(() =>
                workspaceAliasUtils.addAccount(aliases, account, {
                    name: 'Ops Safe',
                }),
            ).toThrow();
        });
    });

    describe('upsert', () => {
        const input = { address: lower, name: 'Treasury', network: null };

        it('adds a checksummed alias stamped with the time', () => {
            expect(workspaceAliasUtils.upsert([], input, now)).toEqual([
                {
                    address: checksum,
                    name: 'Treasury',
                    network: null,
                    updatedAt: now,
                },
            ]);
        });

        it('edits the alias of an existing address and network, whatever the address case', () => {
            const aliases = workspaceAliasUtils.upsert([], input, now);
            const next = workspaceAliasUtils.upsert(
                aliases,
                { ...input, address: checksum, name: 'Vault' },
                now + 1,
            );
            expect(next).toEqual([
                {
                    address: checksum,
                    name: 'Vault',
                    network: null,
                    updatedAt: now + 1,
                },
            ]);
        });

        it('moves an edited name to its new network, leaving no copy behind', () => {
            const aliases = workspaceAliasUtils.upsert([], input, now);
            const moved = workspaceAliasUtils.upsert(
                aliases,
                {
                    ...input,
                    network: Network.POLYGON_MAINNET,
                    previousNetwork: null,
                },
                now + 1,
            );
            expect(moved).toEqual([
                expect.objectContaining({
                    network: Network.POLYGON_MAINNET,
                    updatedAt: now + 1,
                }),
            ]);
        });

        it('replaces the name saved on the network an edited name moves to', () => {
            const aliases = workspaceAliasUtils.upsert(
                workspaceAliasUtils.upsert([], input, now),
                { ...input, name: 'Polygon', network: Network.POLYGON_MAINNET },
                now,
            );
            const moved = workspaceAliasUtils.upsert(
                aliases,
                {
                    ...input,
                    name: 'Moved',
                    network: Network.POLYGON_MAINNET,
                    previousNetwork: null,
                },
                now + 1,
            );
            expect(moved).toEqual([
                expect.objectContaining({
                    name: 'Moved',
                    network: Network.POLYGON_MAINNET,
                }),
            ]);
        });

        it('keeps a name for all networks and a network-bound name apart', () => {
            const aliases = workspaceAliasUtils.upsert([], input, now);
            expect(
                workspaceAliasUtils.upsert(
                    aliases,
                    { ...input, network: Network.BASE_MAINNET },
                    now,
                ),
            ).toHaveLength(2);
        });

        it.each([
            ['a wrong checksum', { address: wrongChecksum }],
            ['not an address', { address: '0x12' }],
            ['an unknown network', { network: 'nope' as Network }],
            ['a name that fails the rules', { name: 'Official Treasury' }],
            ['an address-like name', { name: 'Vault 0x123456' }],
        ])('rejects %s', (_name, override) => {
            expect(() =>
                workspaceAliasUtils.upsert([], { ...input, ...override }, now),
            ).toThrow();
        });

        it.each(sentinels)(
            'refuses to save a name for the sentinel %s, while a normal address saves',
            (address) => {
                expect(() =>
                    workspaceAliasUtils.upsert([], { ...input, address }, now),
                ).toThrow('A sentinel address cannot be named.');
                expect(workspaceAliasUtils.upsert([], input, now)).toHaveLength(
                    1,
                );
            },
        );

        it('accepts an 0x prefix name', () => {
            expect(
                workspaceAliasUtils.upsert(
                    [],
                    { ...input, name: '0xDAO' },
                    now,
                ),
            ).toHaveLength(1);
        });

        it('rejects a new alias over the cap of 500', () => {
            const aliases = Array.from({ length: 500 }, (_, i) => ({
                address: `0x${(i + 1).toString(16).padStart(40, '0')}`,
                name: 'a',
                network: null,
                updatedAt: now,
            }));
            expect(() =>
                workspaceAliasUtils.upsert(aliases, input, now),
            ).toThrow();
        });
    });

    describe('remove', () => {
        it('removes by address (any case) and network', () => {
            const aliases = workspaceAliasUtils.upsert(
                [],
                { address: lower, name: 'A', network: null },
                now,
            );
            expect(
                workspaceAliasUtils.remove(aliases, {
                    address: checksum,
                    network: Network.BASE_MAINNET,
                }),
            ).toHaveLength(1);
            expect(
                workspaceAliasUtils.remove(aliases, {
                    address: checksum,
                    network: null,
                }),
            ).toHaveLength(0);
        });
    });

    describe('tidyName', () => {
        it.each([
            { name: ' Main  Treasury ', expected: 'Main Treasury' },
            { name: 'Main   Treasury', expected: 'Main Treasury' },
            { name: 'Treasury', expected: 'Treasury' },
            { name: '   ', expected: '' },
            // Only spaces are collapsed inside: other whitespace stays for the name checks.
            { name: 'Main\t\tTreasury', expected: 'Main\t\tTreasury' },
        ])('tidies "$name" to "$expected"', ({ name, expected }) => {
            expect(workspaceAliasUtils.tidyName(name)).toEqual(expected);
        });
    });

    describe('dialog checks', () => {
        const treasury = {
            address: checksum,
            name: 'Treasury',
            network: null,
            updatedAt: now,
        };
        const lookAlike = '0xd8dA000000000000000000000000000000006045';

        it('finds the same name on another address, compared as the address book compares names', () => {
            expect(
                workspaceAliasUtils.findSameName([treasury], {
                    address: lookAlike,
                    name: ' TREASURY ',
                }),
            ).toEqual(treasury);
            expect(
                workspaceAliasUtils.findSameName([treasury], {
                    address: lower,
                    name: 'Treasury',
                }),
            ).toBeUndefined();
        });

        it('finds a name that differs only by look-alike characters, and only that', () => {
            const named = [
                { address: lower, name: 'Wallet 3' },
                { address: lower, name: 'Treasury' },
                { address: lower, name: 'Hall' },
            ];
            for (const name of ['Wallet \u0437', 'Tre\u0430sury', 'Ha11']) {
                expect(
                    workspaceAliasUtils.findSameName(named, {
                        address: lookAlike,
                        name,
                    }),
                ).toBeDefined();
            }
            expect(
                workspaceAliasUtils.findSameName(named, {
                    address: lookAlike,
                    name: 'Wallet 4',
                }),
            ).toBeUndefined();
        });

        it('finds a named address with the same first and last 4 characters', () => {
            expect(
                workspaceAliasUtils.findLookAlike([treasury], lookAlike),
            ).toEqual(treasury);
            expect(
                workspaceAliasUtils.findLookAlike([treasury], lower),
            ).toBeUndefined();
            expect(
                workspaceAliasUtils.findLookAlike(
                    [treasury],
                    '0x1111000000000000000000000000000000006045',
                ),
            ).toBeUndefined();
        });
    });
});
