import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import { CapitalFlowDialogId } from '@/modules/capitalFlow/constants/capitalFlowDialogId';
import { CreateDaoDialogId } from '@/modules/createDao/constants/createDaoDialogId';
import * as usePermissionCheckGuardModule from '@/modules/governance/hooks/usePermissionCheckGuard';
import * as DaoService from '@/shared/api/daoService';
import {
    type IDaoPolicy,
    Network,
    PluginInterfaceType,
    PolicyInterfaceType,
    PolicyStrategyType,
} from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { DialogProvider } from '@/shared/components/dialogProvider';
import { FeatureFlagsProvider } from '@/shared/components/featureFlagsProvider';
import * as UseDaoPluginsModule from '@/shared/hooks/useDaoPlugins';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateDaoPlugin,
    generateDialogContext,
    generateFilterComponentPlugin,
    generateReactQueryResultError,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { daoUtils } from '@/shared/utils/daoUtils';
import {
    DaoSettingsPageClient,
    type IDaoSettingsPageClientProps,
} from './daoSettingsPageClient';

jest.mock('@/modules/settings/components/updateDaoContracts', () => ({
    UpdateDaoContracts: () => <div data-testid="update-dao-contracts" />,
}));
jest.mock('@/plugins/adminPlugin/components/adminSettingsPanel', () => ({
    AdminSettingsPanel: () => <div data-testid="admin-settings-mock" />,
}));

describe('<DaoSettingsPageClient /> component', () => {
    const useDaoSpy = jest.spyOn(DaoService, 'useDao');
    const hasSupportedPluginsSpy = jest.spyOn(daoUtils, 'hasSupportedPlugins');
    const useDaoPluginsSpy = jest.spyOn(UseDaoPluginsModule, 'useDaoPlugins');

    beforeEach(() => {
        useDaoPluginsSpy.mockReturnValue([
            generateFilterComponentPlugin({
                id: 'one',
                uniqueId: '1',
                label: 'one',
                meta: generateDaoPlugin({
                    interfaceType: PluginInterfaceType.MULTISIG,
                    address: '0x123',
                }),
            }),
        ]);
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useDaoPluginsSpy.mockReset();
        hasSupportedPluginsSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IDaoSettingsPageClientProps>,
        route: DaoRoute = { kind: 'dao' },
    ) => {
        const completeProps: IDaoSettingsPageClientProps = {
            daoId: 'test',
            ...props,
        };

        return (
            <GukModulesProvider>
                <FeatureFlagsProvider>
                    <DialogProvider>
                        <DaoRouteContext.Provider value={route}>
                            <DaoSettingsPageClient {...completeProps} />
                        </DaoRouteContext.Provider>
                    </DialogProvider>
                </FeatureFlagsProvider>
            </GukModulesProvider>
        );
    };

    it('renders the page title', () => {
        render(createTestComponent());
        expect(
            screen.getByText(/daoSettingsPage.main.title/),
        ).toBeInTheDocument();
    });

    it('renders the dao settings, info and contract update components', () => {
        const dao = generateDao({ id: 'my-dao', name: 'My Dao Name' });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        render(createTestComponent());
        expect(
            screen.getByText(/daoSettingsPage.main.settingsInfoTitle/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/daoSettingsPage.aside.versionInfoTitle/),
        ).toBeInTheDocument();
        expect(screen.getByText('My Dao Name')).toBeInTheDocument();
        expect(screen.getByText(/daoVersionInfo.osValue/)).toBeInTheDocument();
        expect(screen.getByTestId('update-dao-contracts')).toBeInTheDocument();
    });

    it('renders the hierarchy permissions link', () => {
        render(createTestComponent({ isLinkedAccountEnabled: true }));

        expect(
            screen.getByText(/daoSettingsInfo.permissionsLink/),
        ).toBeInTheDocument();
    });

    it('renders the governance processes of the DAO', () => {
        const plugins = [
            generateFilterComponentPlugin({
                uniqueId: '1',
                meta: generateDaoPlugin({ description: 'one' }),
            }),
            generateFilterComponentPlugin({
                uniqueId: '2',
                meta: generateDaoPlugin({ description: 'two' }),
            }),
        ];
        hasSupportedPluginsSpy.mockReturnValue(true);
        useDaoPluginsSpy.mockReturnValue(plugins);
        render(createTestComponent());
        expect(
            screen.getByText(/daoSettingsPage.main.governanceInfoTitle/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(plugins[0].meta.description!),
        ).toBeInTheDocument();
        expect(
            screen.getByText(plugins[1].meta.description!),
        ).toBeInTheDocument();
    });

    it('does not render governance processes section when dao has no supported plugins', () => {
        hasSupportedPluginsSpy.mockReturnValue(false);
        render(createTestComponent());
        expect(
            screen.queryByText(/daoSettingsPage.main.governanceInfoTitle/),
        ).not.toBeInTheDocument();
    });

    it('returns null when DAO cannot be fetched', () => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultError({ error: new Error() }),
        );
        render(createTestComponent());
        expect(
            screen.queryByText(/daoSettingsPage.main.title/),
        ).not.toBeInTheDocument();
    });
    describe('links into the account pages', () => {
        const daoAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
        const network = Network.ETHEREUM_MAINNET;
        const workspaceRoute: DaoRoute = {
            kind: 'workspace',
            ws: 'abc',
            scope: 'scope-id',
        };
        const legacyBase = `/dao/${network}/${daoAddress.toLowerCase()}`;
        const workspaceBase = `/account/${network}/${daoAddress}`;
        const selection = '?ws=abc&scope=scope-id';

        const process = generateDaoPlugin({
            interfaceType: PluginInterfaceType.MULTISIG,
            address: '0x123',
            slug: 'multisig',
        });
        const policy: IDaoPolicy = {
            address: '0x0000000000000000000000000000000000000042',
            interfaceType: PolicyInterfaceType.ROUTER,
            strategy: { type: PolicyStrategyType.ROUTER },
            release: '1',
            build: '1',
            blockTimestamp: 0,
            transactionHash: '0x1',
        };

        const useDaoPoliciesSpy = jest.spyOn(DaoService, 'useDaoPolicies');
        const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');
        const usePermissionCheckGuardSpy = jest.spyOn(
            usePermissionCheckGuardModule,
            'usePermissionCheckGuard',
        );
        const useDialogContextSpy = jest.spyOn(
            dialogProvider,
            'useDialogContext',
        );
        const push = jest.fn();
        const open = jest.fn();

        beforeEach(() => {
            useDaoSpy.mockReturnValue(
                generateReactQueryResultSuccess({
                    data: generateDao({
                        address: daoAddress.toLowerCase(),
                        network,
                        version: '1.4.0',
                    }),
                }),
            );
            hasSupportedPluginsSpy.mockReturnValue(true);
            useDaoPluginsSpy.mockReturnValue([
                generateFilterComponentPlugin({ uniqueId: '1', meta: process }),
            ]);
            useDaoPoliciesSpy.mockReturnValue(
                generateReactQueryResultSuccess({ data: [policy] }),
            );
            useRouterSpy.mockReturnValue({
                push,
            } as unknown as AppRouterInstance);
            // The guard lets the flow through, as for a member allowed to create proposals.
            usePermissionCheckGuardSpy.mockReturnValue({
                check: ({ onSuccess }: { onSuccess?: () => void }) =>
                    onSuccess?.(),
                result: true,
            } as unknown as ReturnType<
                typeof usePermissionCheckGuardModule.usePermissionCheckGuard
            >);
            useDialogContextSpy.mockReturnValue(
                generateDialogContext({ open }),
            );
        });

        afterEach(() => {
            useDaoPoliciesSpy.mockReset();
            useRouterSpy.mockReset();
            usePermissionCheckGuardSpy.mockReset();
            useDialogContextSpy.mockReset();
            push.mockReset();
            open.mockReset();
        });

        const getHrefs = () =>
            screen
                .getAllByRole('link')
                .map((link) => link.getAttribute('href'));

        // Runs the "get started" action of the details dialog the section action opens.
        const startFlow = async (
            actionLabel: RegExp,
            dialogId: string,
        ): Promise<void> => {
            await userEvent.click(
                screen.getByRole('button', { name: actionLabel }),
            );
            const [, options] = open.mock.calls.find(
                ([id]) => id === dialogId,
            )!;
            options.params.onActionClick();
        };

        it('links the processes and policies to the DAO pages on a DAO route', () => {
            render(createTestComponent({ isAutomationEnabled: true }));

            expect(getHrefs()).toEqual(
                expect.arrayContaining([
                    `${legacyBase}/settings/multisig`,
                    `${legacyBase}/settings/automations/${policy.address}`,
                ]),
            );
        });

        it('links the processes and policies to the workspace account pages inside a workspace', () => {
            render(
                createTestComponent(
                    { isAutomationEnabled: true },
                    workspaceRoute,
                ),
            );

            expect(getHrefs()).toEqual(
                expect.arrayContaining([
                    `${workspaceBase}/settings/multisig${selection}`,
                    `${workspaceBase}/settings/automations/${policy.address}${selection}`,
                ]),
            );
        });

        it('opens the create-process wizard of the DAO on a DAO route', async () => {
            render(createTestComponent());
            await startFlow(
                /main\.governanceAction/,
                CreateDaoDialogId.CREATE_PROCESS_DETAILS,
            );

            expect(push).toHaveBeenCalledWith(
                `${legacyBase}/create/0x123/process`,
            );
        });

        it('opens the create-process wizard of the workspace account inside a workspace', async () => {
            render(createTestComponent(undefined, workspaceRoute));
            await startFlow(
                /main\.governanceAction/,
                CreateDaoDialogId.CREATE_PROCESS_DETAILS,
            );

            expect(push).toHaveBeenCalledWith(
                `${workspaceBase}/create/0x123/process${selection}`,
            );
        });

        it('opens the create-policy wizard of the DAO on a DAO route', async () => {
            render(createTestComponent({ isAutomationEnabled: true }));
            await startFlow(
                /main\.automationAction/,
                CapitalFlowDialogId.CREATE_POLICY_DETAILS,
            );

            expect(push).toHaveBeenCalledWith(
                `${legacyBase}/create/0x123/policy`,
            );
        });

        it('opens the create-policy wizard of the workspace account inside a workspace', async () => {
            render(
                createTestComponent(
                    { isAutomationEnabled: true },
                    workspaceRoute,
                ),
            );
            await startFlow(
                /main\.automationAction/,
                CapitalFlowDialogId.CREATE_POLICY_DETAILS,
            );

            expect(push).toHaveBeenCalledWith(
                `${workspaceBase}/create/0x123/policy${selection}`,
            );
        });
    });
});
