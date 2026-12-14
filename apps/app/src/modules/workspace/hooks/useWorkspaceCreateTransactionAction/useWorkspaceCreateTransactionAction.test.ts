import { act, renderHook } from '@testing-library/react';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext } from '@/shared/testUtils';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import type { IWorkspaceSelectAccountDialogParams } from '../../dialogs/workspaceSelectAccountDialog';
import * as useWorkspaceAccountsExecutePermissionModule from '../useWorkspaceAccountsExecutePermission';
import * as useWorkspaceUrlParamsModule from '../useWorkspaceUrlParams';
import {
    type IUseWorkspaceCreateTransactionActionParams,
    useWorkspaceCreateTransactionAction,
} from './useWorkspaceCreateTransactionAction';

describe('useWorkspaceCreateTransactionAction hook', () => {
    const useWorkspaceAccountsExecutePermissionSpy = jest.spyOn(
        useWorkspaceAccountsExecutePermissionModule,
        'useWorkspaceAccountsExecutePermission',
    );
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');
    const useWorkspaceUrlParamsSpy = jest.spyOn(
        useWorkspaceUrlParamsModule,
        'useWorkspaceUrlParams',
    );

    const open = jest.fn();
    const close = jest.fn();
    const push = jest.fn();

    const daoAccount: IWorkspaceAccount = {
        id: `${Network.ETHEREUM_SEPOLIA}-0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5`,
        type: WorkspaceAccountType.DAO,
        address: '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
        network: Network.ETHEREUM_SEPOLIA,
    };
    const safeAccount: IWorkspaceAccount = {
        id: `${Network.ETHEREUM_SEPOLIA}-0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419`,
        type: WorkspaceAccountType.SAFE,
        address: '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
        network: Network.ETHEREUM_SEPOLIA,
    };

    const label = 'app.workspace.useWorkspaceCreateTransactionAction.label';

    // The create flows exit back to the page the action is on, workspace selection and filters included.
    const query = 'ws=demo&page=2';
    const getCreateUrl = (account: IWorkspaceAccount, flow: string) =>
        `/account/${account.network}/${account.address}/create/${flow}?ws=demo&returnTo=${encodeURIComponent(`/transactions?${query}`)}`;

    const mockPermissions = (
        permissions: Record<string, boolean>,
        isPending = false,
    ) =>
        useWorkspaceAccountsExecutePermissionSpy.mockReturnValue({
            permissions,
            isPending,
        });

    const renderAction = (
        params?: Partial<IUseWorkspaceCreateTransactionActionParams>,
    ) =>
        renderHook(() =>
            useWorkspaceCreateTransactionAction({
                accounts: [daoAccount, safeAccount],
                ...params,
            }),
        ).result.current;

    const lastDialogParams = () =>
        (
            open.mock.calls.at(-1)?.[1] as
                | { params: IWorkspaceSelectAccountDialogParams }
                | undefined
        )?.params;

    beforeEach(() => {
        mockPermissions({});
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open, close }),
        );
        useRouterSpy.mockReturnValue({ push } as unknown as AppRouterInstance);
        usePathnameSpy.mockReturnValue('/transactions');
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams(query) as unknown as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );
        useWorkspaceUrlParamsSpy.mockReturnValue({
            ws: 'demo',
            scope: undefined,
            workspaceId: 'demo',
            isPathWorkspace: false,
        });
    });

    afterEach(() => {
        useWorkspaceAccountsExecutePermissionSpy.mockReset();
        useDialogContextSpy.mockReset();
        useRouterSpy.mockReset();
        usePathnameSpy.mockReset();
        useSearchParamsSpy.mockReset();
        useWorkspaceUrlParamsSpy.mockReset();
        open.mockReset();
        close.mockReset();
        push.mockReset();
    });

    it('checks the permissions of the accounts in view', () => {
        renderAction({ accounts: [safeAccount] });

        expect(useWorkspaceAccountsExecutePermissionSpy).toHaveBeenCalledWith([
            safeAccount,
        ]);
    });

    it('returns no action when the wallet cannot create a transaction on any account', () => {
        expect(renderAction()).toBeUndefined();
    });

    it('returns no action while the permissions are being read', () => {
        mockPermissions({ [daoAccount.id]: true }, true);

        expect(renderAction()).toBeUndefined();
        expect(renderAction({ selectedAccount: daoAccount })).toBeUndefined();
    });

    it('links to the execute flow of the selected DAO account', () => {
        mockPermissions({ [daoAccount.id]: true });

        expect(
            renderAction({
                accounts: [daoAccount],
                selectedAccount: daoAccount,
            }),
        ).toEqual({
            label,
            href: getCreateUrl(daoAccount, 'execute'),
        });
    });

    it('links to the transaction wizard of a selected Safe account the wallet owns', () => {
        mockPermissions({ [safeAccount.id]: true });

        expect(
            renderAction({
                accounts: [safeAccount],
                selectedAccount: safeAccount,
            }),
        ).toEqual({
            label,
            href: getCreateUrl(safeAccount, 'transaction'),
        });
    });

    it('links to the create flow of the single account in view, without asking', () => {
        mockPermissions({ [safeAccount.id]: true });

        expect(renderAction({ accounts: [safeAccount] })).toEqual({
            label,
            href: getCreateUrl(safeAccount, 'transaction'),
        });
    });

    it('names the actions preset the create flow opens with', () => {
        mockPermissions({ [daoAccount.id]: true });

        expect(
            renderAction({ accounts: [daoAccount], actionsPreset: 'transfer' })
                ?.href,
        ).toEqual(`${getCreateUrl(daoAccount, 'execute')}&actions=transfer`);
    });

    it('returns no action for a selected account the wallet cannot use, whatever the others allow', () => {
        mockPermissions({ [daoAccount.id]: true, [safeAccount.id]: false });

        expect(renderAction({ selectedAccount: safeAccount })).toBeUndefined();
    });

    it('opens the account selection when several accounts are in view, the unusable ones disabled', () => {
        mockPermissions({ [safeAccount.id]: true });

        const action = renderAction();
        expect(action?.label).toEqual(label);
        act(() => action?.onClick?.());

        expect(open).toHaveBeenCalledWith(
            WorkspaceDialogId.SELECT_ACCOUNT,
            expect.anything(),
        );
        expect(lastDialogParams()).toEqual(
            expect.objectContaining({
                accounts: [daoAccount, safeAccount],
                variant: 'transaction',
                disabledAccountIds: [daoAccount.id],
            }),
        );
    });

    it('closes the selection and opens the create flow of the account picked', () => {
        mockPermissions({ [safeAccount.id]: true });

        const action = renderAction();
        act(() => action?.onClick?.());
        expect(lastDialogParams()).toBeDefined();
        act(() => lastDialogParams()?.onAccountSelected(safeAccount));

        expect(close).toHaveBeenCalledWith(WorkspaceDialogId.SELECT_ACCOUNT);
        expect(push).toHaveBeenCalledWith(
            getCreateUrl(safeAccount, 'transaction'),
        );
    });
});
