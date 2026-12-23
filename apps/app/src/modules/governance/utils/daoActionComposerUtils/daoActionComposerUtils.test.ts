import { IconType } from '@aragon/gov-ui-kit';
import {
    type IDao,
    type IDaoPlugin,
    PluginInterfaceType,
} from '@/shared/api/daoService';
import {
    generateDao,
    generateDaoPermission,
    generateDaoPlugin,
} from '@/shared/testUtils';
import { pluginRegistryUtils } from '@/shared/utils/pluginRegistryUtils';
import { mockTranslations } from '@/test/utils';
import {
    type IProposalAction,
    ProposalActionType,
} from '../../api/governanceService';
import type { IActionComposerInputItem } from '../../components/actionComposer';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import type {
    IActionComposerPluginData,
    IPluginActionsParams,
} from '../../types';
import {
    daoActionComposerUtils,
    type IGetDaoComposerAccountParams,
} from './daoActionComposerUtils';

describe('daoActionComposerUtils', () => {
    const { tMock } = mockTranslations;

    const interfaceType = PluginInterfaceType.MULTISIG;
    const daoAddress = '0x1111111111111111111111111111111111111111';
    const otherAddress = '0x2222222222222222222222222222222222222222';
    const pluginAddress = '0x3333333333333333333333333333333333333333';
    const otherPluginAddress = '0x4444444444444444444444444444444444444444';
    const permissionId = '0xabc123';

    const getPluginActions = jest.fn<
        IActionComposerPluginData,
        [IPluginActionsParams]
    >();

    const buildItem = (
        item?: Partial<IActionComposerInputItem>,
    ): IActionComposerInputItem => ({
        id: 'item',
        name: 'Item',
        icon: IconType.SETTINGS,
        groupId: pluginAddress,
        defaultValue: { to: pluginAddress } as IProposalAction,
        ...item,
    });

    const buildGroup = (address: string) => ({
        id: address,
        name: 'Plugin',
        address,
    });

    const buildPlugin = (plugin?: Partial<IDaoPlugin>) =>
        generateDaoPlugin({ interfaceType, address: pluginAddress, ...plugin });

    const buildDao = (dao?: Partial<IDao>) =>
        generateDao({ address: daoAddress, plugins: [buildPlugin()], ...dao });

    const getAccount = (params?: Partial<IGetDaoComposerAccountParams>) =>
        daoActionComposerUtils.getAccount({
            daoId: 'dao-id',
            dao: buildDao(),
            t: tMock,
            ...params,
        });

    // The actions and groups offered after the ones of the DAO itself, which always come first.
    const getOffered = (params?: Partial<IGetDaoComposerAccountParams>) => {
        const { items, groups } = getAccount(params).actions;
        expect(items[0].id).toEqual(ProposalActionType.METADATA_UPDATE);
        expect(groups[0].id).toEqual(daoAddress);

        return {
            items: items.slice(1).map(({ id }) => id),
            groups: groups.slice(1).map(({ id }) => id),
        };
    };

    beforeAll(() => {
        pluginRegistryUtils.registerSlotFunction({
            slotId: GovernanceSlotId.GOVERNANCE_PLUGIN_ACTIONS,
            pluginId: interfaceType,
            function: (params) =>
                getPluginActions(params as IPluginActionsParams),
        });
    });

    beforeEach(() => {
        // Every plugin has one action, named after its address and with a form of its own.
        getPluginActions.mockImplementation(({ plugin: { address } }) => ({
            items: [buildItem({ id: address, groupId: address })],
            groups: [buildGroup(address)],
            components: { [address]: () => null },
        }));
    });

    afterEach(() => {
        getPluginActions.mockReset();
    });

    describe('plugin actions', () => {
        it('offers the actions of every plugin in order, skipping the plugins without any', () => {
            const plugins = [
                buildPlugin(),
                buildPlugin({ interfaceType: PluginInterfaceType.UNKNOWN }),
                buildPlugin({ address: otherPluginAddress }),
            ];
            const dao = buildDao({ plugins });

            expect(getOffered({ dao })).toEqual({
                items: [pluginAddress, otherPluginAddress],
                groups: [pluginAddress, otherPluginAddress],
            });
            expect(getAccount({ dao }).actions.components).toEqual(
                expect.objectContaining({
                    [pluginAddress]: expect.any(Function),
                    [otherPluginAddress]: expect.any(Function),
                }),
            );
            expect(getPluginActions).toHaveBeenCalledWith({
                plugin: plugins[0],
                t: tMock,
            });
        });

        it('keeps the forms of the plugins of linked accounts, without offering their actions', () => {
            const dao = buildDao({
                plugins: [
                    buildPlugin({ daoAddress }),
                    buildPlugin({
                        address: otherPluginAddress,
                        daoAddress: otherAddress,
                    }),
                ],
            });

            expect(getOffered({ dao })).toEqual({
                items: [pluginAddress],
                groups: [pluginAddress],
            });
            expect(getAccount({ dao }).actions.components).toHaveProperty(
                otherPluginAddress,
            );
        });

        it('adds the forms of the host DAO, without offering its actions', () => {
            const hostDao = buildDao({
                address: otherAddress,
                plugins: [buildPlugin({ address: otherPluginAddress })],
            });

            expect(getOffered({ hostDao }).items).toEqual([pluginAddress]);
            expect(getAccount({ hostDao }).actions.components).toHaveProperty(
                otherPluginAddress,
            );
        });

        it('builds the actions of a plugin once when the host DAO executes the actions itself', () => {
            const dao = buildDao();
            getAccount({ dao, hostDao: dao });

            expect(getPluginActions).toHaveBeenCalledTimes(1);
        });
    });

    describe('plugin actions requiring a permission', () => {
        const mockItems = (...items: Partial<IActionComposerInputItem>[]) =>
            getPluginActions.mockReturnValue({
                items: items.map(buildItem),
                groups: [buildGroup(pluginAddress), buildGroup(otherAddress)],
            });

        const permission = {
            permissionId,
            whereAddress: pluginAddress,
            whoAddress: daoAddress,
        };

        it('offers the action when the DAO has the permission on its target', () => {
            mockItems({ id: 'gated', requiredPermissionId: permissionId });

            expect(
                getOffered({
                    permissions: [generateDaoPermission(permission)],
                }),
            ).toEqual({ items: ['gated'], groups: [pluginAddress] });
        });

        it.each([
            {
                name: 'is granted on a different contract',
                override: { whereAddress: otherAddress },
            },
            {
                name: 'is granted to another address than the DAO',
                override: { whoAddress: otherAddress },
            },
            {
                name: 'is a different one',
                override: { permissionId: '0xother' },
            },
        ])(
            'hides the action and its group when the permission $name',
            ({ override }) => {
                mockItems({ id: 'gated', requiredPermissionId: permissionId });

                expect(
                    getOffered({
                        permissions: [
                            generateDaoPermission({
                                ...permission,
                                ...override,
                            }),
                        ],
                    }),
                ).toEqual({ items: [], groups: [] });
            },
        );

        it.each([
            { name: 'not loaded', permissions: undefined },
            { name: 'empty', permissions: [] },
        ])(
            'only offers the actions without a required permission when the permissions are $name',
            ({ permissions }) => {
                mockItems(
                    { id: 'gated', requiredPermissionId: permissionId },
                    { id: 'ungated' },
                );

                expect(getOffered({ permissions })).toEqual({
                    items: ['ungated'],
                    groups: [pluginAddress],
                });
            },
        );

        it('drops only the groups left without actions', () => {
            mockItems(
                { id: 'kept', requiredPermissionId: permissionId },
                {
                    id: 'filtered',
                    groupId: otherAddress,
                    requiredPermissionId: permissionId,
                    defaultValue: { to: otherAddress } as IProposalAction,
                },
            );

            expect(
                getOffered({
                    permissions: [generateDaoPermission(permission)],
                }),
            ).toEqual({ items: ['kept'], groups: [pluginAddress] });
        });

        it('matches the permission id case-insensitively', () => {
            mockItems({ id: 'gated', requiredPermissionId: '0xABCDEF' });
            const permissions = [
                generateDaoPermission({
                    ...permission,
                    permissionId: '0xabcdef',
                }),
            ];

            expect(getOffered({ permissions }).items).toEqual(['gated']);
        });

        it('throws when the action has no target to check the permission on', () => {
            mockItems({
                requiredPermissionId: permissionId,
                defaultValue: undefined,
            });

            expect(() => getAccount({ permissions: [] })).toThrow();
        });
    });
});
