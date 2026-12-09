import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render } from '@testing-library/react';
import * as useWalletAccountModule from '@/modules/application/hooks/useWalletAccount';
import * as useWalletConnectedModule from '@/modules/application/hooks/useWalletConnected';
import { CreateDaoDialogId } from '@/modules/createDao/constants/createDaoDialogId';
import type { IUseEnsNameReturn } from '@/modules/ens';
import * as ensModule from '@/modules/ens';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import * as useAdminStatusModule from '@/shared/hooks/useAdminStatus';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateDaoPlugin,
    generateDialogContext,
} from '@/shared/testUtils';
import * as adminOnboardingModule from './adminOnboarding';
import {
    DashboardOnboarding,
    type IDashboardOnboardingProps,
} from './dashboardOnboarding';
import * as nonAdminOnboardingModule from './nonAdminOnboarding';

describe('<DashboardOnboarding /> component', () => {
    const useWalletAccountSpy = jest.spyOn(
        useWalletAccountModule,
        'useWalletAccount',
    );
    const useWalletConnectedSpy = jest.spyOn(
        useWalletConnectedModule,
        'useWalletConnected',
    );
    const useEnsNameSpy = jest.spyOn(ensModule, 'useEnsName');
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useAdminStatusSpy = jest.spyOn(
        useAdminStatusModule,
        'useAdminStatus',
    );
    const nonAdminOnboardingSpy = jest.spyOn(
        nonAdminOnboardingModule,
        'NonAdminOnboarding',
    );
    const adminOnboardingSpy = jest.spyOn(
        adminOnboardingModule,
        'AdminOnboarding',
    );

    const adminPlugin = generateDaoPlugin({ slug: 'admin' });
    const dao = generateDao({
        address: '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
        network: Network.ETHEREUM_MAINNET,
    });

    beforeEach(() => {
        useWalletAccountSpy.mockReturnValue({
            address: undefined,
            chainId: 1,
            isConnecting: false,
            isReconnecting: false,
        });
        useWalletConnectedSpy.mockReturnValue(false);
        useEnsNameSpy.mockReturnValue({
            data: null,
            isLoading: false,
        } as unknown as IUseEnsNameReturn);
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        useAdminStatusSpy.mockReturnValue({
            isAdminMember: false,
            isLoading: false,
            adminPlugin,
        });
        nonAdminOnboardingSpy.mockReturnValue(<div>non-admin-onboarding</div>);
        adminOnboardingSpy.mockReturnValue(<div>admin-onboarding</div>);
    });

    afterEach(() => {
        useWalletAccountSpy.mockReset();
        useWalletConnectedSpy.mockReset();
        useEnsNameSpy.mockReset();
        useDialogContextSpy.mockReset();
        useAdminStatusSpy.mockReset();
        nonAdminOnboardingSpy.mockReset();
        adminOnboardingSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IDashboardOnboardingProps>,
        route: DaoRoute = { kind: 'dao' },
    ) => {
        const completeProps: IDashboardOnboardingProps = { dao, ...props };

        return (
            <GukModulesProvider>
                <DaoRouteContext.Provider value={route}>
                    <DashboardOnboarding {...completeProps} />
                </DaoRouteContext.Provider>
            </GukModulesProvider>
        );
    };

    it('links the admins to the members page of the DAO', () => {
        render(createTestComponent());

        expect(nonAdminOnboardingSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                viewAdminsHref: `/dao/${Network.ETHEREUM_MAINNET}/${dao.address}/members?members=admin`,
            }),
            undefined,
        );
    });

    it('links the admins to the members of the workspace scope inside a workspace', () => {
        render(
            createTestComponent(
                {},
                { kind: 'workspace', ws: 'abc', scope: 'scope-id' },
            ),
        );

        expect(nonAdminOnboardingSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                viewAdminsHref: '/members?ws=abc&scope=scope-id&members=admin',
            }),
            undefined,
        );
    });
    it('opens the create-process details with the DAO and the admin plugin, the dialog building the wizard link', () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        useWalletConnectedSpy.mockReturnValue(true);
        useAdminStatusSpy.mockReturnValue({
            isAdminMember: true,
            isLoading: false,
            adminPlugin,
        });
        render(createTestComponent());

        const { onAddGovernance } = adminOnboardingSpy.mock.calls[0][0];
        onAddGovernance();

        expect(open).toHaveBeenCalledWith(
            CreateDaoDialogId.CREATE_PROCESS_DETAILS,
            { params: { dao, pluginAddress: adminPlugin.address } },
        );
    });
});
