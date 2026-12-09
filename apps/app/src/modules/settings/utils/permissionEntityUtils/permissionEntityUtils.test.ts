import {
    type IDaoPlugin,
    type IPermissionEntityRef,
    PermissionEntityExternalBrandId,
    PluginInterfaceType,
} from '@/shared/api/daoService';
import type { IFilterComponentPlugin } from '@/shared/components/pluginFilterComponent';
import { mockTranslations } from '@/test/utils';
import { ALLOW_FLAG, ANY_ADDR } from '../../constants/permissionSentinels';
import {
    type IPermissionAccountRef,
    type IPermissionEntity,
    permissionEntityUtils,
} from './permissionEntityUtils';

interface ISafeBrandCase {
    name: string;
    label: string;
    layer: IPermissionEntityRef['layer'];
}

interface IProcessBodyNameCase {
    name: string;
    label: string;
    interfaceType: string;
    expected: { label: string; tag: string | undefined; detailName: string };
}

describe('permissionEntity Utils', () => {
    const t = mockTranslations.tMock;

    describe('resolvePermissionEntity', () => {
        const pluginAddress = '0x1234567890123456789012345678901234567890';
        const daoAddress = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
        const unknownAddress = '0x000000000000000000000000000000000000dead';

        const daoPlugins = [
            {
                id: 'multisig',
                uniqueId: `${pluginAddress}-multisig`,
                label: 'Multisig',
                meta: {
                    address: pluginAddress,
                    name: 'Core',
                    interfaceType: 'multisig',
                    release: '1',
                    build: '2',
                } as IDaoPlugin,
                props: {},
            },
        ] satisfies IFilterComponentPlugin<IDaoPlugin>[];

        const accounts: IPermissionAccountRef[] = [
            { address: daoAddress, name: 'Patito DAO', avatarSrc: undefined },
        ];

        it.each([
            {
                description: 'resolves ANY_ADDR to "Anyone" sentinel',
                address: ANY_ADDR,
                expected: {
                    label: 'app.settings.permissionSentinel.anyone',
                    isSentinel: true,
                    tag: undefined,
                    type: 'sentinel',
                },
            },
            {
                // VRB-2 [S6] guard: this case pins the `.toLowerCase()` calls in
                // `resolvePermissionEntity` — the kit helper checksum-validates
                // before case-folding, so dropping them breaks sentinel matching.
                description: 'resolves ANY_ADDR case-insensitively to "Anyone"',
                address: ANY_ADDR.toUpperCase(),
                expected: {
                    label: 'app.settings.permissionSentinel.anyone',
                    isSentinel: true,
                    tag: undefined,
                    type: 'sentinel',
                },
            },
            {
                // Named only as a condition: as the party, ALLOW_FLAG is its raw address.
                description:
                    'leaves ALLOW_FLAG as a plain address outside the condition role',
                address: ALLOW_FLAG,
                expected: {
                    label: undefined,
                    isSentinel: false,
                    tag: undefined,
                    type: 'address',
                },
            },
            {
                description:
                    'keeps the custom label and uses the contract name beside the version',
                address: pluginAddress,
                expected: {
                    label: 'Core',
                    detailName: 'Multisig v1.2',
                    isSentinel: false,
                    tag: 'MULTISIG',
                    type: 'plugin',
                },
            },
            {
                description: 'resolves a matching account to its DAO name',
                address: daoAddress,
                expected: {
                    label: 'Patito DAO',
                    isSentinel: false,
                    tag: undefined,
                    type: 'dao',
                },
            },
            {
                // No name: the address widget shows the address and names it from the address book.
                description: 'leaves an unknown address without a name',
                address: unknownAddress,
                expected: {
                    label: undefined,
                    isSentinel: false,
                    tag: undefined,
                    type: 'address',
                },
            },
        ])('$description', ({ address, expected }) => {
            const result: IPermissionEntity =
                permissionEntityUtils.resolvePermissionEntity(address, {
                    t,
                    daoPlugins,
                    accounts,
                });

            expect(result.label).toEqual(expected.label);
            expect(result.tag).toEqual(expected.tag);
            expect(result.isSentinel).toEqual(expected.isSentinel);
            expect(result.type).toEqual(expected.type);
            if (expected.detailName != null) {
                expect(result.detailName).toEqual(expected.detailName);
            }
            expect(result.address).toEqual(address);
        });

        it.each([
            ['its own name', 'Core', PluginInterfaceType.MULTISIG, 'osx'],
            [
                'a fallback name built by the app',
                '',
                PluginInterfaceType.MULTISIG,
                undefined,
            ],
            [
                'a Safe, named by the app',
                'Core',
                PluginInterfaceType.SAFE,
                undefined,
            ],
        ] as const)(
            'says a plugin name comes from OSx metadata only for %s',
            (_, name, interfaceType, source) => {
                const plugin = {
                    ...daoPlugins[0],
                    meta: { ...daoPlugins[0].meta, name, interfaceType },
                };
                const result = permissionEntityUtils.resolvePermissionEntity(
                    pluginAddress,
                    { t, daoPlugins: [plugin] },
                );

                expect(result.source).toBe(source);
            },
        );

        it.each([
            [ANY_ADDR, 'who', 'anyone'],
            [ANY_ADDR, 'where', 'anyContract'],
            [ALLOW_FLAG, 'condition', 'noCondition'],
        ] as const)(
            'names the sentinel %s by the part it plays (%s)',
            (address, role, key) => {
                const result = permissionEntityUtils.resolvePermissionEntity(
                    address,
                    { t, role },
                );

                expect(result.label).toEqual(
                    `app.settings.permissionSentinel.${key}`,
                );
                expect(result.isSentinel).toBe(true);
            },
        );

        it.each([
            [ALLOW_FLAG, 'who'],
            [ALLOW_FLAG, 'where'],
            [ANY_ADDR, 'condition'],
        ] as const)(
            'shows the sentinel %s as its raw address in a part it does not name (%s)',
            (address, role) => {
                const result = permissionEntityUtils.resolvePermissionEntity(
                    address,
                    { t, role },
                );

                expect(result.isSentinel).toBe(false);
                expect(result.label).toBeUndefined();
            },
        );

        it('finds a sentinel whatever the case of its address', () => {
            expect(
                permissionEntityUtils.getSentinel(ANY_ADDR.toUpperCase()),
            ).toBe('anyAddress');
            expect(permissionEntityUtils.getSentinel(ALLOW_FLAG)).toBe(
                'allowFlag',
            );
            expect(
                permissionEntityUtils.getSentinel(unknownAddress),
            ).toBeUndefined();
        });

        it('gives a normal address no sentinel name, whatever its role', () => {
            const result = permissionEntityUtils.resolvePermissionEntity(
                unknownAddress,
                { t, role: 'where' },
            );

            expect(result.isSentinel).toBe(false);
            expect(result.label).toBeUndefined();
        });

        it('presents backend-unresolved addresses as their address, not a placeholder label', () => {
            const result = permissionEntityUtils.resolvePermissionEntity(
                unknownAddress,
                {
                    t,
                    entity: {
                        address: unknownAddress,
                        label: 'Unknown address',
                        layer: 'unknown',
                        status: 'unknown',
                    },
                },
            );

            expect(result).toMatchObject({
                type: 'address',
                layer: 'unknown',
            });
            expect(result.label).toBeUndefined();
        });

        it('prefers backend-enriched entity metadata over local fallbacks', () => {
            const result = permissionEntityUtils.resolvePermissionEntity(
                unknownAddress,
                {
                    t,
                    entity: {
                        address: unknownAddress,
                        interfaceType: 'tokenVoting',
                        label: 'Historical Token Voting',
                        layer: 'historicalPlugin',
                        status: 'uninstalled',
                    },
                },
            );

            expect(result).toMatchObject({
                label: 'Historical Token Voting',
                tag: 'TOKENVOTING',
                type: 'plugin',
                detailName: 'Historical Token Voting',
                layer: 'historicalPlugin',
                status: 'uninstalled',
            });
        });

        it.each(['topLevelPlugin', 'processInternal'] as const)(
            'uses the matched plugin version under a custom backend %s name',
            (layer) => {
                const result = permissionEntityUtils.resolvePermissionEntity(
                    pluginAddress,
                    {
                        t,
                        daoPlugins,
                        entity: {
                            address: pluginAddress,
                            label: 'Test',
                            interfaceType: 'multisig',
                            layer,
                            parentPluginName: 'Parent process',
                        },
                    },
                );

                expect(result).toMatchObject({
                    label: 'Test',
                    detailName: 'Multisig v1.2',
                    versionName: 'Multisig v1.2',
                });
            },
        );

        it('uses the local plugin formatter when a backend plugin label is only the raw interface type', () => {
            const gaugeAddress = '0x8ab7f7b617b5248358ea9c9b728f3c2edbaa97a2';
            const result = permissionEntityUtils.resolvePermissionEntity(
                gaugeAddress,
                {
                    t,
                    daoPlugins: [
                        {
                            id: 'gauge',
                            uniqueId: `${gaugeAddress}-gauge`,
                            label: 'gauge',
                            meta: {
                                address: gaugeAddress,
                                interfaceType: 'gauge',
                                subdomain: 'citrea-xctr-gauge-voter-0',
                            } as IDaoPlugin,
                            props: {},
                        },
                    ],
                    entity: {
                        address: gaugeAddress,
                        interfaceType: 'gauge',
                        label: 'gauge',
                        layer: 'topLevelPlugin',
                        status: 'installed',
                    },
                },
            );

            expect(result).toMatchObject({
                label: 'Citrea Xctr Gauge Voter 0',
                tag: 'GAUGE',
                type: 'plugin',
                detailName: 'Citrea Xctr Gauge Voter 0',
                versionName: undefined,
                layer: 'topLevelPlugin',
            });
        });

        // LBL-1 guard: a recognized Safe brand is hoisted above the backend label,
        // the interface type, and the layer fallbacks — in and out of processInternal.
        it.each<ISafeBrandCase>([
            {
                name: 'identifies a recognized Safe before backend labels or interface types',
                label: 'Treasury signers',
                layer: 'processInternal',
            },
            {
                name: 'identifies a recognized Safe outside the process-internal layer',
                label: 'Backend multisig label',
                layer: 'externalActor',
            },
        ])('$name', ({ label, layer }) => {
            const result = permissionEntityUtils.resolvePermissionEntity(
                unknownAddress,
                {
                    t,
                    entity: {
                        address: unknownAddress,
                        brandId: PermissionEntityExternalBrandId.SAFE,
                        interfaceType: 'multisig',
                        label,
                        layer,
                        parentPluginName: 'Core Governance',
                    },
                },
            );

            expect(result).toMatchObject({
                brandId: PermissionEntityExternalBrandId.SAFE,
                label: 'Safe',
                tag: undefined,
                type: 'plugin',
                layer,
                // The parent process name describes the body's container, not the
                // address itself, so it must never become the Safe's detail line.
                detailName: 'Safe',
            });
        });

        it.each<IProcessBodyNameCase>([
            {
                name: 'names internal process bodies by their interface type, not the generic layer label',
                label: 'Process internal',
                interfaceType: 'tokenVoting',
                expected: {
                    label: 'Token Voting',
                    tag: undefined,
                    detailName: 'Core Governance',
                },
            },
            {
                name: 'renders internal bodies with the real name and type from the backend label',
                label: 'Founders',
                interfaceType: 'multisig',
                expected: {
                    label: 'Founders',
                    tag: 'MULTISIG',
                    detailName: 'Core Governance',
                },
            },
        ])('$name', ({ label, interfaceType, expected }) => {
            const result = permissionEntityUtils.resolvePermissionEntity(
                unknownAddress,
                {
                    t,
                    daoPlugins,
                    entity: {
                        address: unknownAddress,
                        label,
                        layer: 'processInternal',
                        interfaceType,
                        parentPluginAddress: pluginAddress,
                        parentPluginName: 'Core Governance',
                    },
                },
            );

            expect(result).toMatchObject({
                ...expected,
                type: 'plugin',
                layer: 'processInternal',
                versionName: undefined,
            });
        });
    });
});
