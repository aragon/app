import { renderHook } from '@testing-library/react';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import { createElement, type PropsWithChildren } from 'react';
import * as daoService from '@/shared/api/daoService';
import { type IDaoPlugin, Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { pluginGroupFilter } from '@/shared/hooks/useDaoPlugins';
import { DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateDaoPlugin,
    generateDialogContext,
    generateFilterComponentPlugin,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { GovernanceDialogId } from '../../constants/governanceDialogId';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import type { ISelectPluginDialogParams } from '../../dialogs/selectPluginDialog';
import * as usePermissionCheckGuardModule from '../usePermissionCheckGuard';
import {
    type IUseCreateProposalActionParams,
    useCreateProposalAction,
} from './useCreateProposalAction';

describe('useCreateProposalAction hook', () => {
    const usePermissionCheckGuardSpy = jest.spyOn(
        usePermissionCheckGuardModule,
        'usePermissionCheckGuard',
    );
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');
    const useDaoSpy = jest.spyOn(daoService, 'useDao');

    const dao = generateDao({
        address: '0xDao',
        network: Network.ETHEREUM_MAINNET,
    });
    const plugin = generateDaoPlugin({ address: '0xPlugin' });
    const pluginTab = generateFilterComponentPlugin<IDaoPlugin, object>({
        id: 'token',
        uniqueId: 'token-1',
        meta: plugin,
    });
    const createProposalUrl = `/dao/${Network.ETHEREUM_MAINNET}/0xDao/create/0xPlugin/proposal`;

    const push = jest.fn();
    const check = jest.fn();
    const open = jest.fn();

    beforeEach(() => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        useRouterSpy.mockReturnValue({ push } as unknown as AppRouterInstance);
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        usePermissionCheckGuardSpy.mockReturnValue({ check, result: false });
        usePathnameSpy.mockReturnValue('/dao/mainnet/example/dashboard');
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams('ws=abc&scope=s') as unknown as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );
    });

    afterEach(() => {
        usePermissionCheckGuardSpy.mockReset();
        useDialogContextSpy.mockReset();
        useRouterSpy.mockReset();
        usePathnameSpy.mockReset();
        useSearchParamsSpy.mockReset();
        useDaoSpy.mockReset();
        push.mockReset();
        check.mockReset();
        open.mockReset();
    });

    const renderCreateProposalAction = (
        params?: Partial<IUseCreateProposalActionParams>,
        wrapper?: React.ComponentType<PropsWithChildren>,
    ) =>
        renderHook(
            () =>
                useCreateProposalAction({
                    daoId: 'dao-id',
                    activePlugin: pluginTab,
                    plugins: [pluginTab],
                    ...params,
                }),
            { wrapper },
        );

    it('guards the proposal creation with the permission check of the selected process', () => {
        renderCreateProposalAction();

        expect(usePermissionCheckGuardSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                permissionNamespace: 'proposal',
                slotId: GovernanceSlotId.GOVERNANCE_PERMISSION_CHECK_PROPOSAL_CREATION,
                plugin,
                daoId: 'dao-id',
            }),
        );
    });

    it('links to the create-proposal page of the process when the user can create proposals', () => {
        usePermissionCheckGuardSpy.mockReturnValue({ check, result: true });
        const { result } = renderCreateProposalAction();

        expect(result.current).toEqual({
            label: 'app.governance.useCreateProposalAction.label',
            href: createProposalUrl,
        });
    });

    it('opens the create-proposal page inside the workspace, returning to the current page, when given a workspace selection', () => {
        usePermissionCheckGuardSpy.mockReturnValue({ check, result: true });
        usePathnameSpy.mockReturnValue('/overview');
        const daoAddress = '0x1234567890123456789012345678901234567890';
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({
                    address: daoAddress,
                    network: Network.ETHEREUM_MAINNET,
                }),
            }),
        );
        const { result } = renderCreateProposalAction(
            undefined,
            ({ children }) =>
                createElement(
                    DaoRouteContext.Provider,
                    { value: { kind: 'workspace', ws: 'abc', scope: 's' } },
                    children,
                ),
        );

        const returnTo = encodeURIComponent('/overview?ws=abc&scope=s');
        const workspaceUrl = `/account/${Network.ETHEREUM_MAINNET}/${daoAddress}/create/0xPlugin/proposal?ws=abc&scope=s&returnTo=${returnTo}`;
        expect(result.current.href).toEqual(workspaceUrl);

        usePermissionCheckGuardSpy.mock.calls[0][0].onSuccess?.();
        expect(push).toHaveBeenCalledWith(workspaceUrl);
    });

    it('runs the permission check when the user cannot create proposals yet', () => {
        const { result } = renderCreateProposalAction();

        expect(result.current.href).toBeUndefined();
        result.current.onClick?.();
        expect(check).toHaveBeenCalled();
    });

    it('redirects to the create-proposal page once the permission check succeeds', () => {
        renderCreateProposalAction();

        usePermissionCheckGuardSpy.mock.calls[0][0].onSuccess?.();
        expect(push).toHaveBeenCalledWith(createProposalUrl);
    });

    it('opens the process selection when there are several processes', () => {
        const groupTab = generateFilterComponentPlugin<IDaoPlugin, object>({
            ...pluginGroupFilter,
            meta: generateDaoPlugin(),
        });
        const { result } = renderCreateProposalAction({
            activePlugin: groupTab,
            plugins: [groupTab, pluginTab],
        });

        expect(result.current.href).toBeUndefined();
        result.current.onClick?.();

        expect(open).toHaveBeenCalledWith(GovernanceDialogId.SELECT_PLUGIN, {
            params: expect.objectContaining({
                daoId: 'dao-id',
                initialPlugin: undefined,
            }),
        });
    });

    it('preselects the selected process and checks the permission of the process picked in the selection', () => {
        const otherTab = generateFilterComponentPlugin<IDaoPlugin, object>({
            id: 'multisig',
            uniqueId: 'multisig-1',
            meta: generateDaoPlugin({ address: '0xOther' }),
        });
        const { result } = renderCreateProposalAction({
            plugins: [pluginTab, otherTab],
        });

        result.current.onClick?.();
        const { params } = open.mock.calls[0][1] as {
            params: ISelectPluginDialogParams;
        };
        expect(params.initialPlugin).toEqual(pluginTab);

        params.onPluginSelected?.(otherTab.meta);
        expect(check).toHaveBeenCalledWith(
            expect.objectContaining({ plugin: otherTab.meta }),
        );
    });
});
