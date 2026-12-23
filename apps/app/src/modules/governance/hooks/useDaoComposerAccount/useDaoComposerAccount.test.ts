import { IconType } from '@aragon/gov-ui-kit';
import { renderHook } from '@testing-library/react';
import * as daoService from '@/shared/api/daoService';
import { Network, type PluginInterfaceType } from '@/shared/api/daoService';
import {
    generateDao,
    generateDaoPermission,
    generateDaoPlugin,
    generateReactQueryResultError,
    generateReactQueryResultLoading,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { pluginRegistryUtils } from '@/shared/utils/pluginRegistryUtils';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import {
    type IUseDaoComposerAccountParams,
    useDaoComposerAccount,
} from './useDaoComposerAccount';

describe('useDaoComposerAccount hook', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useAllDaoPermissionsSpy = jest.spyOn(
        daoService,
        'useAllDaoPermissions',
    );

    const network = Network.ETHEREUM_SEPOLIA;
    const daoAddress = '0x1111111111111111111111111111111111111111';
    const pluginAddress = '0x2222222222222222222222222222222222222222';
    const hostPluginAddress = '0x3333333333333333333333333333333333333333';
    const daoId = `${network}-${daoAddress}`;

    const pluginId = 'use-dao-composer-account-test-plugin';
    const requiredPermissionId = '0xgated';

    const generatePlugin = (address: string) =>
        generateDaoPlugin({
            address,
            interfaceType: pluginId as PluginInterfaceType,
        });
    const dao = generateDao({
        id: daoId,
        address: daoAddress,
        network,
        plugins: [generatePlugin(pluginAddress)],
    });
    const permissions = [
        generateDaoPermission({
            permissionId: requiredPermissionId,
            whoAddress: daoAddress,
            whereAddress: pluginAddress,
        }),
    ];

    beforeAll(() => {
        // One action per plugin, which needs a permission.
        pluginRegistryUtils.registerSlotFunction({
            slotId: GovernanceSlotId.GOVERNANCE_PLUGIN_ACTIONS,
            pluginId,
            function: ({ plugin }: { plugin: daoService.IDaoPlugin }) => ({
                groups: [],
                items: [
                    {
                        id: plugin.address,
                        name: 'Plugin action',
                        icon: IconType.SETTINGS,
                        requiredPermissionId,
                        defaultValue: { to: plugin.address },
                    },
                ],
                components: { [plugin.address]: () => null },
            }),
        });
    });

    beforeEach(() => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        mockPermissions(permissions);
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useAllDaoPermissionsSpy.mockReset();
    });

    const mockPermissions = (data?: daoService.IDaoPermission[]) =>
        useAllDaoPermissionsSpy.mockReturnValue({ data } as ReturnType<
            typeof daoService.useAllDaoPermissions
        >);

    const renderAccount = (
        initialProps: IUseDaoComposerAccountParams = { daoId },
    ) => renderHook(useDaoComposerAccount, { initialProps });

    it('loads the DAO and its permissions and returns its account', () => {
        const { result } = renderAccount();

        expect(useDaoSpy).toHaveBeenCalledWith(
            { urlParams: { id: daoId } },
            { enabled: true },
        );
        expect(useAllDaoPermissionsSpy).toHaveBeenCalledWith(
            { urlParams: { network, daoAddress } },
            { enabled: true },
        );
        expect(result.current.isError).toBe(false);
        expect(result.current.account).toEqual(
            expect.objectContaining({
                network,
                address: daoAddress,
                transfer: {},
                actionDefaults: { daoId },
            }),
        );
    });

    it('returns no account and no error while the DAO is loading', () => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof daoService.useDao
            >,
        );
        const { result } = renderAccount();
        expect(result.current).toEqual({ account: undefined, isError: false });
    });

    it('does not wait for the permissions, and adds the actions needing one once they are loaded', () => {
        mockPermissions();
        const { result, rerender } = renderAccount();
        const getItemIds = () =>
            result.current.account?.actions.items.map(({ id }) => id);
        expect(result.current.account).toBeDefined();
        expect(getItemIds()).not.toContain(pluginAddress);

        mockPermissions(permissions);
        rerender({ daoId });
        expect(getItemIds()).toContain(pluginAddress);
    });

    it('has the forms of the host DAO too, but not its actions', () => {
        const hostDao = generateDao({
            plugins: [generatePlugin(hostPluginAddress)],
        });
        const { result } = renderAccount({ daoId, hostDao });

        const { items, components } = result.current.account!.actions;
        expect(components).toHaveProperty(pluginAddress);
        expect(components).toHaveProperty(hostPluginAddress);
        expect(items.map(({ id }) => id)).not.toContain(hostPluginAddress);
    });

    it('returns an error when the DAO could not be loaded', () => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultError({ error: new Error('failed') }),
        );
        const { result } = renderAccount();
        expect(result.current).toEqual({ account: undefined, isError: true });
    });

    it('keeps the account when loading the DAO again fails', () => {
        useDaoSpy.mockReturnValue({
            ...generateReactQueryResultError({ error: new Error('failed') }),
            data: dao,
        } as unknown as ReturnType<typeof daoService.useDao>);
        const { result } = renderAccount();
        expect(result.current.account).toBeDefined();
        expect(result.current.isError).toBe(false);
    });

    it('returns the same account until its data changes', () => {
        const { result, rerender } = renderAccount();
        const { account } = result.current;
        rerender({ daoId });
        expect(result.current.account).toBe(account);
    });

    it('loads nothing without a DAO', () => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof daoService.useDao
            >,
        );
        const { result } = renderAccount({});

        expect(useDaoSpy).toHaveBeenCalledWith(expect.anything(), {
            enabled: false,
        });
        expect(useAllDaoPermissionsSpy).toHaveBeenCalledWith(
            expect.anything(),
            { enabled: false },
        );
        expect(result.current).toEqual({ account: undefined, isError: false });
    });
});
