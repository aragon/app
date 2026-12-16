import { renderHook } from '@testing-library/react';
import * as useConnectWalletModule from '@/modules/application/hooks/useConnectWallet';
import * as useWalletConnectedModule from '@/modules/application/hooks/useWalletConnected';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext } from '@/shared/testUtils';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import { useWorkspaceCreateAccountDialog } from './useWorkspaceCreateAccountDialog';

describe('useWorkspaceCreateAccountDialog hook', () => {
    const open = jest.fn();
    const connect = jest.fn();
    const onCreated = jest.fn();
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

    it('asks for a wallet, then opens the dialog with the callback', () => {
        useWalletConnectedSpy.mockReturnValue(false);
        const { result } = renderHook(() => useWorkspaceCreateAccountDialog());

        result.current({ onCreated });

        expect(open).not.toHaveBeenCalled();
        expect(connect).toHaveBeenCalledTimes(1);

        const [{ onSuccess }] = connect.mock.calls[0];
        onSuccess();

        expect(open).toHaveBeenLastCalledWith(
            WorkspaceDialogId.CREATE_ACCOUNT,
            {
                params: { onCreated },
                stack: undefined,
            },
        );
    });

    it('opens stacked when asked', () => {
        useWalletConnectedSpy.mockReturnValue(true);
        const { result } = renderHook(() => useWorkspaceCreateAccountDialog());

        result.current({ onCreated }, { stack: true });

        expect(open).toHaveBeenCalledWith(WorkspaceDialogId.CREATE_ACCOUNT, {
            params: { onCreated },
            stack: true,
        });
    });
});
