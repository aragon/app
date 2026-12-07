import { renderHook } from '@testing-library/react';
import * as useConnectWalletModule from '@/modules/application/hooks/useConnectWallet';
import * as useWalletConnectedModule from '@/modules/application/hooks/useWalletConnected';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext } from '@/shared/testUtils';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import { useWorkspaceAddAccountsDialog } from './useWorkspaceAddAccountsDialog';

describe('useWorkspaceAddAccountsDialog hook', () => {
    const open = jest.fn();
    const connect = jest.fn();
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useConnectWalletSpy = jest.spyOn(
        useConnectWalletModule,
        'useConnectWallet',
    );
    const useWalletConnectedSpy = jest.spyOn(
        useWalletConnectedModule,
        'useWalletConnected',
    );

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        useConnectWalletSpy.mockReturnValue({ connect });
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        useConnectWalletSpy.mockReset();
        useWalletConnectedSpy.mockReset();
        open.mockReset();
        connect.mockReset();
    });

    it('opens the add accounts dialog when a wallet is connected', () => {
        useWalletConnectedSpy.mockReturnValue(true);
        const { result } = renderHook(() =>
            useWorkspaceAddAccountsDialog('demo'),
        );

        result.current();

        expect(open).toHaveBeenCalledWith(WorkspaceDialogId.ADD_ACCOUNTS, {
            params: { workspaceId: 'demo' },
        });
    });

    it('asks to connect a wallet first, then opens the dialog', () => {
        useWalletConnectedSpy.mockReturnValue(false);
        const { result } = renderHook(() =>
            useWorkspaceAddAccountsDialog('demo'),
        );

        result.current();

        expect(open).not.toHaveBeenCalled();
        expect(connect).toHaveBeenCalledTimes(1);

        const [{ onSuccess }] = connect.mock.calls[0];
        onSuccess();

        expect(open).toHaveBeenLastCalledWith(WorkspaceDialogId.ADD_ACCOUNTS, {
            params: { workspaceId: 'demo' },
        });
    });
});
