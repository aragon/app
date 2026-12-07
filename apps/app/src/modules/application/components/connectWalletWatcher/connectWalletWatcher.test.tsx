import * as AppKit from '@reown/appkit/react';
import { render } from '@testing-library/react';
import { connectWalletRequest } from '../../hooks/useConnectWallet';
import * as UseWalletAccount from '../../hooks/useWalletAccount';
import * as UseWalletConnected from '../../hooks/useWalletConnected';
import { ConnectWalletWatcher } from './connectWalletWatcher';

describe('<ConnectWalletWatcher /> component', () => {
    const useAppKitStateSpy = jest.spyOn(AppKit, 'useAppKitState');
    const useWalletConnectedSpy = jest.spyOn(
        UseWalletConnected,
        'useWalletConnected',
    );
    const useWalletAccountSpy = jest.spyOn(
        UseWalletAccount,
        'useWalletAccount',
    );

    const setModalOpen = (open: boolean) =>
        useAppKitStateSpy.mockReturnValue({
            open,
            loading: false,
            initialized: true,
            connectingWallet: undefined,
        } as ReturnType<typeof AppKit.useAppKitState>);

    const setWalletAccount = (
        values?: Partial<ReturnType<typeof UseWalletAccount.useWalletAccount>>,
    ) =>
        useWalletAccountSpy.mockReturnValue({
            address: undefined,
            chainId: undefined,
            isConnecting: false,
            isReconnecting: false,
            ...values,
        });

    beforeEach(() => {
        setModalOpen(false);
        setWalletAccount();
        useWalletConnectedSpy.mockReturnValue(false);
    });

    afterEach(() => {
        useAppKitStateSpy.mockReset();
        useWalletConnectedSpy.mockReset();
        useWalletAccountSpy.mockReset();
        connectWalletRequest.clear();
    });

    it('calls onSuccess once when the wallet connects', () => {
        const onSuccess = jest.fn();
        const onError = jest.fn();
        connectWalletRequest.start({ onSuccess, onError });
        const { rerender } = render(<ConnectWalletWatcher />);

        setModalOpen(true);
        rerender(<ConnectWalletWatcher />);
        useWalletConnectedSpy.mockReturnValue(true);
        rerender(<ConnectWalletWatcher />);
        setModalOpen(false);
        rerender(<ConnectWalletWatcher />);

        expect(onSuccess).toHaveBeenCalledTimes(1);
        expect(onError).not.toHaveBeenCalled();
        expect(connectWalletRequest.get()).toBeUndefined();
    });

    it('calls onError when the wallet modal closes with no wallet connected', () => {
        const onSuccess = jest.fn();
        const onError = jest.fn();
        connectWalletRequest.start({ onSuccess, onError });
        const { rerender } = render(<ConnectWalletWatcher />);

        setModalOpen(true);
        rerender(<ConnectWalletWatcher />);
        setModalOpen(false);
        rerender(<ConnectWalletWatcher />);

        expect(onError).toHaveBeenCalledTimes(1);
        expect(onSuccess).not.toHaveBeenCalled();
        expect(connectWalletRequest.get()).toBeUndefined();
    });

    it('does not call onError before the wallet modal has opened', () => {
        const onError = jest.fn();
        connectWalletRequest.start({ onError });
        render(<ConnectWalletWatcher />);

        expect(onError).not.toHaveBeenCalled();
        expect(connectWalletRequest.get()).toBeDefined();
    });

    it('waits for the wallet to settle before calling onError', () => {
        const onError = jest.fn();
        connectWalletRequest.start({ onError });
        const { rerender } = render(<ConnectWalletWatcher />);

        setModalOpen(true);
        rerender(<ConnectWalletWatcher />);
        setWalletAccount({ isConnecting: true });
        setModalOpen(false);
        rerender(<ConnectWalletWatcher />);
        expect(onError).not.toHaveBeenCalled();

        setWalletAccount();
        rerender(<ConnectWalletWatcher />);
        expect(onError).toHaveBeenCalledTimes(1);
    });

    it('calls onSuccess when the wallet connects after the modal closed while connecting', () => {
        const onSuccess = jest.fn();
        const onError = jest.fn();
        connectWalletRequest.start({ onSuccess, onError });
        const { rerender } = render(<ConnectWalletWatcher />);

        setModalOpen(true);
        rerender(<ConnectWalletWatcher />);
        setWalletAccount({ address: '0x123' });
        setModalOpen(false);
        rerender(<ConnectWalletWatcher />);
        useWalletConnectedSpy.mockReturnValue(true);
        rerender(<ConnectWalletWatcher />);

        expect(onSuccess).toHaveBeenCalledTimes(1);
        expect(onError).not.toHaveBeenCalled();
    });

    it('settles only the latest request when a new one replaces it', () => {
        const firstOnSuccess = jest.fn();
        const secondOnSuccess = jest.fn();
        connectWalletRequest.start({ onSuccess: firstOnSuccess });
        connectWalletRequest.start({ onSuccess: secondOnSuccess });
        const { rerender } = render(<ConnectWalletWatcher />);

        useWalletConnectedSpy.mockReturnValue(true);
        rerender(<ConnectWalletWatcher />);

        expect(firstOnSuccess).not.toHaveBeenCalled();
        expect(secondOnSuccess).toHaveBeenCalledTimes(1);
    });

    it('does nothing without a pending request', () => {
        const { rerender } = render(<ConnectWalletWatcher />);
        setModalOpen(true);
        rerender(<ConnectWalletWatcher />);
        setModalOpen(false);
        rerender(<ConnectWalletWatcher />);

        expect(connectWalletRequest.get()).toBeUndefined();
    });
});
