import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import * as useWizardReturnToModule from '@/modules/application/hooks/useWizardReturnTo';
import * as useDaoProposalsCountModule from '@/modules/governance/hooks/useDaoProposalsCount';
import * as usePermissionCheckGuardModule from '@/modules/governance/hooks/usePermissionCheckGuard';
import { Network } from '@/shared/api/daoService';
import * as useDaoPluginsModule from '@/shared/hooks/useDaoPlugins';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateDaoPlugin,
    generateFilterComponentPlugin,
} from '@/shared/testUtils';
import {
    AragonDemoPoliciesPageHeader,
    type IAragonDemoPoliciesPageHeaderProps,
} from './aragonDemoPoliciesPageHeader';

// The header artwork is a static import, which Jest maps to a plain path that next/image cannot size. The image
// component is a forwardRef object, which cannot be spied on, so the module is mocked.
jest.mock('next/image', () => ({
    __esModule: true,
    default: () => null,
}));

describe('<AragonDemoPoliciesPageHeader /> component', () => {
    const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');
    const useDaoPluginsSpy = jest.spyOn(useDaoPluginsModule, 'useDaoPlugins');
    const useDaoProposalsCountSpy = jest.spyOn(
        useDaoProposalsCountModule,
        'useDaoProposalsCount',
    );
    const usePermissionCheckGuardSpy = jest.spyOn(
        usePermissionCheckGuardModule,
        'usePermissionCheckGuard',
    );
    const useWizardReturnToQuerySpy = jest.spyOn(
        useWizardReturnToModule,
        'useWizardReturnToQuery',
    );

    const daoAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const pluginAddress = '0x00C51Fad10462780e488B54D413aD92B28b88204';
    const dao = generateDao({
        network: Network.ETHEREUM_MAINNET,
        address: daoAddress.toLowerCase(),
        ens: 'demo.dao.eth',
    });
    const push = jest.fn();

    beforeEach(() => {
        useRouterSpy.mockReturnValue({ push } as unknown as AppRouterInstance);
        useDaoPluginsSpy.mockReturnValue([
            generateFilterComponentPlugin({
                meta: generateDaoPlugin({ address: pluginAddress }),
            }),
        ]);
        useDaoProposalsCountSpy.mockReturnValue('3');
        usePermissionCheckGuardSpy.mockReturnValue({
            check: jest.fn(),
            result: true,
        });
        useWizardReturnToQuerySpy.mockReturnValue({ returnTo: '/overview' });
    });

    afterEach(() => {
        useRouterSpy.mockReset();
        useDaoPluginsSpy.mockReset();
        useDaoProposalsCountSpy.mockReset();
        usePermissionCheckGuardSpy.mockReset();
        useWizardReturnToQuerySpy.mockReset();
        push.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IAragonDemoPoliciesPageHeaderProps>,
        route: DaoRoute = { kind: 'dao' },
    ) => {
        const completeProps: IAragonDemoPoliciesPageHeaderProps = {
            dao,
            ...props,
        };

        return (
            <GukModulesProvider>
                <DaoRouteContext.Provider value={route}>
                    <AragonDemoPoliciesPageHeader {...completeProps} />
                </DaoRouteContext.Provider>
            </GukModulesProvider>
        );
    };

    it('opens the proposal wizard of the DAO on a DAO route', async () => {
        render(createTestComponent());

        await userEvent.click(screen.getByRole('button', { name: /cta/ }));

        expect(push).toHaveBeenCalledWith(
            `/dao/${Network.ETHEREUM_MAINNET}/demo.dao.eth/create/${pluginAddress}/proposal`,
        );
    });

    it('opens the proposal wizard of the workspace account inside a workspace, returning to this page', async () => {
        render(
            createTestComponent(undefined, {
                kind: 'workspace',
                ws: 'abc',
                scope: 'scope-id',
            }),
        );

        await userEvent.click(screen.getByRole('button', { name: /cta/ }));

        expect(push).toHaveBeenCalledWith(
            `/account/${Network.ETHEREUM_MAINNET}/${daoAddress}/create/${pluginAddress}/proposal?ws=abc&scope=scope-id&returnTo=%2Foverview`,
        );
    });
});
