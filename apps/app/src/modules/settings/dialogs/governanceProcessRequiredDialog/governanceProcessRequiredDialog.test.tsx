import { Dialog, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import * as usePermissionCheckGuardModule from '@/modules/governance/hooks/usePermissionCheckGuard';
import * as daoService from '@/shared/api/daoService';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateDaoPlugin,
    generateDialogContext,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import {
    GovernanceProcessRequiredDialog,
    type IGovernanceProcessRequiredDialogProps,
} from './governanceProcessRequiredDialog';

describe('<GovernanceProcessRequiredDialog /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const usePermissionCheckGuardSpy = jest.spyOn(
        usePermissionCheckGuardModule,
        'usePermissionCheckGuard',
    );

    const daoAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const network = Network.ETHEREUM_MAINNET;
    const plugin = generateDaoPlugin({ address: '0x123' });
    const push = jest.fn();

    beforeEach(() => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({
                    address: daoAddress.toLowerCase(),
                    network,
                }),
            }),
        );
        useRouterSpy.mockReturnValue({ push } as unknown as AppRouterInstance);
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        usePermissionCheckGuardSpy.mockReturnValue({
            check: jest.fn(),
            result: true,
        });
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useRouterSpy.mockReset();
        useDialogContextSpy.mockReset();
        usePermissionCheckGuardSpy.mockReset();
        push.mockReset();
    });

    const createTestComponent = (route: DaoRoute = { kind: 'dao' }) => {
        const props: IGovernanceProcessRequiredDialogProps = {
            location: {
                id: 'governance-process-required',
                params: { daoId: 'dao-id', plugin, title: 'Title' },
            },
        };

        return (
            <GukModulesProvider>
                <Dialog.Root open={true}>
                    <DaoRouteContext.Provider value={route}>
                        <GovernanceProcessRequiredDialog {...props} />
                    </DaoRouteContext.Provider>
                </Dialog.Root>
            </GukModulesProvider>
        );
    };

    // The guard calls back once the wallet is allowed to create the proposal adding the process.
    const runGuardSuccess = () => {
        const { onSuccess } = usePermissionCheckGuardSpy.mock.calls.at(-1)![0];
        onSuccess?.();
    };

    it('opens the create-process wizard of the DAO on a DAO route', () => {
        const legacyUrl = `/dao/${network}/${daoAddress.toLowerCase()}/create/0x123/process`;
        render(createTestComponent());

        expect(
            screen.getByRole('link', { name: /feedback\.action/ }),
        ).toHaveAttribute('href', legacyUrl);

        runGuardSuccess();
        expect(push).toHaveBeenCalledWith(legacyUrl);
    });

    it('opens the create-process wizard of the workspace account when opened inside a workspace', () => {
        const workspaceUrl = `/account/${network}/${daoAddress}/create/0x123/process?ws=abc&scope=scope-id`;
        render(
            createTestComponent({
                kind: 'workspace',
                ws: 'abc',
                scope: 'scope-id',
            }),
        );

        expect(
            screen.getByRole('link', { name: /feedback\.action/ }),
        ).toHaveAttribute('href', workspaceUrl);

        runGuardSuccess();
        expect(push).toHaveBeenCalledWith(workspaceUrl);
    });
});
