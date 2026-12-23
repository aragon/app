import { IconType } from '@aragon/gov-ui-kit';
import { PluginInterfaceType } from '@/shared/api/daoService';
import {
    generateDao,
    generateDaoPermission,
    generateDaoPlugin,
} from '@/shared/testUtils';
import { pluginRegistryUtils } from '@/shared/utils/pluginRegistryUtils';
import { mockTranslations } from '@/test/utils';
import type { IProposalAction } from '../../api/governanceService';
import type { IActionComposerInputItem } from '../../components/actionComposer';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import type { IPluginActionsParams } from '../../types';
import { daoActionComposerUtils } from './daoActionComposerUtils';

describe('daoActionComposerUtils', () => {
    const { tMock } = mockTranslations;

    describe('getDaoPluginActions', () => {
        let getSlotFunctionSpy: jest.SpyInstance;

        beforeEach(() => {
            getSlotFunctionSpy = jest.spyOn(
                pluginRegistryUtils,
                'getSlotFunction',
            );
        });

        afterEach(() => {
            getSlotFunctionSpy.mockRestore();
        });

        it('calls the plugin actions slot function of each plugin with the plugin and the translation function', () => {
            const multisigPlugin = generateDaoPlugin({
                address: '0xA',
                interfaceType: PluginInterfaceType.MULTISIG,
            });
            const tokenPlugin = generateDaoPlugin({
                address: '0xB',
                interfaceType: PluginInterfaceType.TOKEN_VOTING,
            });
            const dao = generateDao({
                plugins: [multisigPlugin, tokenPlugin],
            });
            const slotFunction = jest.fn(() => ({ items: [], groups: [] }));
            getSlotFunctionSpy.mockReturnValue(slotFunction);

            daoActionComposerUtils.getDaoPluginActions(dao, tMock);

            expect(getSlotFunctionSpy).toHaveBeenCalledWith({
                pluginId: PluginInterfaceType.MULTISIG,
                slotId: GovernanceSlotId.GOVERNANCE_PLUGIN_ACTIONS,
            });
            expect(slotFunction).toHaveBeenCalledWith({
                plugin: multisigPlugin,
                t: tMock,
            });
            expect(slotFunction).toHaveBeenCalledWith({
                plugin: tokenPlugin,
                t: tMock,
            });
        });

        it('merges the items, groups and components of the plugins and skips plugins without a slot function', () => {
            const dao = generateDao({
                plugins: [
                    generateDaoPlugin({
                        interfaceType: PluginInterfaceType.MULTISIG,
                    }),
                    generateDaoPlugin({
                        interfaceType: PluginInterfaceType.UNKNOWN,
                    }),
                ],
            });
            const item = {
                id: 'item',
                name: 'Item',
                icon: IconType.SETTINGS,
                groupId: 'group',
                defaultValue: { to: '0xA' } as IProposalAction,
            };
            const group = { id: 'group', name: 'Group', address: '0x0' };
            const component = () => null;
            getSlotFunctionSpy.mockImplementation(({ pluginId }) =>
                pluginId === PluginInterfaceType.MULTISIG
                    ? () => ({
                          items: [item],
                          groups: [group],
                          components: { item: component },
                      })
                    : undefined,
            );

            const result = daoActionComposerUtils.getDaoPluginActions(
                dao,
                tMock,
            );

            expect(result).toEqual({
                pluginItems: [item],
                pluginGroups: [group],
                pluginComponents: { item: component },
            });
        });

        it('offers the actions of the plugins of the DAO, not the ones of its linked accounts', () => {
            const daoAddress = '0x1111111111111111111111111111111111111111';
            const linkedAddress = '0x2222222222222222222222222222222222222222';
            const dao = generateDao({
                address: daoAddress,
                plugins: [
                    generateDaoPlugin({ address: '0xA', daoAddress }),
                    generateDaoPlugin({
                        address: '0xB',
                        daoAddress: undefined,
                    }),
                    generateDaoPlugin({
                        address: '0xC',
                        daoAddress: linkedAddress,
                    }),
                ],
            });
            // No required permission, which would hide the action of the linked account too.
            getSlotFunctionSpy.mockReturnValue(
                ({ plugin }: IPluginActionsParams) => ({
                    items: [{ id: plugin.address }],
                    groups: [],
                }),
            );

            const { items } = daoActionComposerUtils.getDaoActions({
                dao,
                t: tMock,
            });
            const itemIds = items.map(({ id }) => id);

            expect(itemIds).toEqual(expect.arrayContaining(['0xA', '0xB']));
            expect(itemIds).not.toContain('0xC');
        });

        it('returns empty actions when the DAO is not loaded', () => {
            const result = daoActionComposerUtils.getDaoPluginActions(
                undefined,
                tMock,
            );

            expect(result).toEqual({
                pluginItems: [],
                pluginGroups: [],
                pluginComponents: {},
            });
            expect(getSlotFunctionSpy).not.toHaveBeenCalled();
        });
    });

    describe('getDaoActions', () => {
        const pluginAddress = '0x1111111111111111111111111111111111111111';
        const otherAddress = '0x2222222222222222222222222222222222222222';
        const daoAddress = '0x3333333333333333333333333333333333333333';
        const permissionId = '0xabc123';

        const dao = generateDao({ address: daoAddress });

        const getDaoPluginActionsSpy = jest.spyOn(
            daoActionComposerUtils,
            'getDaoPluginActions',
        );
        const getDaoPermissionActionsSpy = jest.spyOn(
            daoActionComposerUtils,
            'getDaoPermissionActions',
        );

        const buildPluginItem = (
            overrides: Partial<IActionComposerInputItem> = {},
        ): IActionComposerInputItem => ({
            id: 'item',
            name: 'Item',
            icon: IconType.SETTINGS,
            groupId: pluginAddress,
            defaultValue: { to: pluginAddress } as IProposalAction,
            ...overrides,
        });

        beforeEach(() => {
            // Isolate the plugin path: permission-registry actions are covered
            // by their own suites, so keep System B empty here.
            getDaoPermissionActionsSpy.mockReturnValue({
                items: [],
                groups: [],
                components: {},
            });
        });

        afterEach(() => {
            getDaoPluginActionsSpy.mockReset();
            getDaoPermissionActionsSpy.mockReset();
        });

        it('keeps a plugin item whose required permission is granted on the action target', () => {
            getDaoPluginActionsSpy.mockReturnValue({
                pluginItems: [
                    buildPluginItem({
                        id: 'i1',
                        requiredPermissionId: permissionId,
                    }),
                ],
                pluginGroups: [
                    {
                        id: pluginAddress,
                        name: 'Plugin',
                        address: pluginAddress,
                    },
                ],
                pluginComponents: {},
            });

            const result = daoActionComposerUtils.getDaoActions({
                dao,
                t: tMock,
                permissions: [
                    generateDaoPermission({
                        permissionId,
                        whereAddress: pluginAddress,
                        whoAddress: daoAddress,
                    }),
                ],
            });

            expect(result.items.map((item) => item.id)).toEqual(['i1']);
            expect(result.groups.map((group) => group.id)).toEqual([
                pluginAddress,
            ]);
        });

        it('filters out a plugin item when the permission is granted on a different contract', () => {
            getDaoPluginActionsSpy.mockReturnValue({
                pluginItems: [
                    buildPluginItem({
                        id: 'i1',
                        requiredPermissionId: permissionId,
                    }),
                ],
                pluginGroups: [
                    {
                        id: pluginAddress,
                        name: 'Plugin',
                        address: pluginAddress,
                    },
                ],
                pluginComponents: {},
            });

            const result = daoActionComposerUtils.getDaoActions({
                dao,
                t: tMock,
                permissions: [
                    generateDaoPermission({
                        permissionId,
                        whereAddress: otherAddress,
                        whoAddress: daoAddress,
                    }),
                ],
            });

            expect(result.items).toEqual([]);
            expect(result.groups).toEqual([]);
        });

        it('filters out a plugin item when the permission is granted to another address than the DAO', () => {
            getDaoPluginActionsSpy.mockReturnValue({
                pluginItems: [
                    buildPluginItem({
                        id: 'i1',
                        requiredPermissionId: permissionId,
                    }),
                ],
                pluginGroups: [
                    {
                        id: pluginAddress,
                        name: 'Plugin',
                        address: pluginAddress,
                    },
                ],
                pluginComponents: {},
            });

            const result = daoActionComposerUtils.getDaoActions({
                dao,
                t: tMock,
                permissions: [
                    generateDaoPermission({
                        permissionId,
                        whereAddress: pluginAddress,
                        whoAddress: otherAddress,
                    }),
                ],
            });

            expect(result.items).toEqual([]);
            expect(result.groups).toEqual([]);
        });

        it('filters out a plugin item when the required permission id is not granted', () => {
            getDaoPluginActionsSpy.mockReturnValue({
                pluginItems: [
                    buildPluginItem({
                        id: 'i1',
                        requiredPermissionId: permissionId,
                    }),
                ],
                pluginGroups: [
                    {
                        id: pluginAddress,
                        name: 'Plugin',
                        address: pluginAddress,
                    },
                ],
                pluginComponents: {},
            });

            const result = daoActionComposerUtils.getDaoActions({
                dao,
                t: tMock,
                permissions: [
                    generateDaoPermission({
                        permissionId: '0xother',
                        whereAddress: pluginAddress,
                        whoAddress: daoAddress,
                    }),
                ],
            });

            expect(result.items).toEqual([]);
        });

        it('keeps items without a requiredPermissionId regardless of permissions', () => {
            getDaoPluginActionsSpy.mockReturnValue({
                pluginItems: [buildPluginItem({ id: 'i1' })],
                pluginGroups: [
                    {
                        id: pluginAddress,
                        name: 'Plugin',
                        address: pluginAddress,
                    },
                ],
                pluginComponents: {},
            });

            const result = daoActionComposerUtils.getDaoActions({
                dao,
                t: tMock,
                permissions: [],
            });

            expect(result.items.map((item) => item.id)).toEqual(['i1']);
        });

        it('filters out permission-gated items but keeps ungated ones when permissions are undefined', () => {
            getDaoPluginActionsSpy.mockReturnValue({
                pluginItems: [
                    buildPluginItem({
                        id: 'gated',
                        requiredPermissionId: permissionId,
                    }),
                    buildPluginItem({ id: 'ungated' }),
                ],
                pluginGroups: [
                    {
                        id: pluginAddress,
                        name: 'Plugin',
                        address: pluginAddress,
                    },
                ],
                pluginComponents: {},
            });

            const result = daoActionComposerUtils.getDaoActions({
                dao,
                t: tMock,
                permissions: undefined,
            });

            expect(result.items.map((item) => item.id)).toEqual(['ungated']);
            expect(result.groups.map((group) => group.id)).toEqual([
                pluginAddress,
            ]);
        });

        it('prunes plugin groups left without any items after filtering', () => {
            getDaoPluginActionsSpy.mockReturnValue({
                pluginItems: [
                    buildPluginItem({
                        id: 'kept',
                        groupId: pluginAddress,
                        requiredPermissionId: permissionId,
                        defaultValue: { to: pluginAddress } as IProposalAction,
                    }),
                    buildPluginItem({
                        id: 'filtered',
                        groupId: otherAddress,
                        requiredPermissionId: permissionId,
                        defaultValue: { to: otherAddress } as IProposalAction,
                    }),
                ],
                pluginGroups: [
                    {
                        id: pluginAddress,
                        name: 'Plugin',
                        address: pluginAddress,
                    },
                    { id: otherAddress, name: 'Other', address: otherAddress },
                ],
                pluginComponents: {},
            });

            const result = daoActionComposerUtils.getDaoActions({
                dao,
                t: tMock,
                permissions: [
                    generateDaoPermission({
                        permissionId,
                        whereAddress: pluginAddress,
                        whoAddress: daoAddress,
                    }),
                ],
            });

            expect(result.items.map((item) => item.id)).toEqual(['kept']);
            expect(result.groups.map((group) => group.id)).toEqual([
                pluginAddress,
            ]);
        });

        it('matches the required permission id case-insensitively', () => {
            getDaoPluginActionsSpy.mockReturnValue({
                pluginItems: [
                    buildPluginItem({
                        id: 'i1',
                        requiredPermissionId: '0xABCDEF',
                    }),
                ],
                pluginGroups: [
                    {
                        id: pluginAddress,
                        name: 'Plugin',
                        address: pluginAddress,
                    },
                ],
                pluginComponents: {},
            });

            const result = daoActionComposerUtils.getDaoActions({
                dao,
                t: tMock,
                permissions: [
                    generateDaoPermission({
                        permissionId: '0xabcdef',
                        whereAddress: pluginAddress,
                        whoAddress: daoAddress,
                    }),
                ],
            });

            expect(result.items.map((item) => item.id)).toEqual(['i1']);
        });

        it('throws when a plugin item declares a requiredPermissionId but has no target', () => {
            getDaoPluginActionsSpy.mockReturnValue({
                pluginItems: [
                    buildPluginItem({
                        id: 'i1',
                        requiredPermissionId: permissionId,
                        defaultValue: undefined,
                    }),
                ],
                pluginGroups: [],
                pluginComponents: {},
            });

            expect(() =>
                daoActionComposerUtils.getDaoActions({
                    dao,
                    t: tMock,
                    permissions: [],
                }),
            ).toThrow();
        });
    });
});
