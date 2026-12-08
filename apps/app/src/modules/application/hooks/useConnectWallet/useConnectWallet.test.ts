import * as AppKit from '@reown/appkit/react';
import { renderHook } from '@testing-library/react';
import * as NextNavigation from 'next/navigation';
import { Network } from '@/shared/api/daoService';
import * as DialogProvider from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { generateDialogContext } from '@/shared/testUtils';
import { connectWalletRequest, useConnectWallet } from './useConnectWallet';

describe('useConnectWallet hook', () => {
    const appKit = AppKit.modal!;
    const openSpy = jest.spyOn(appKit, 'open');
    const isOpenSpy = jest.spyOn(appKit, 'isOpen');
    const switchNetworkSpy = jest.spyOn(appKit, 'switchNetwork');
    const useParamsSpy = jest.spyOn(NextNavigation, 'useParams');
    const useDialogContextSpy = jest.spyOn(DialogProvider, 'useDialogContext');

    beforeEach(() => {
        isOpenSpy.mockReturnValue(false);
        useParamsSpy.mockReturnValue({});
        useDialogContextSpy.mockReturnValue(generateDialogContext());
    });

    afterEach(() => {
        openSpy.mockReset();
        isOpenSpy.mockReset();
        switchNetworkSpy.mockReset();
        useParamsSpy.mockReset();
        useDialogContextSpy.mockReset();
        connectWalletRequest.clear();
    });

    it('opens the wallet modal on its Connect view', () => {
        const { result } = renderHook(() => useConnectWallet());
        result.current.connect();
        expect(openSpy).toHaveBeenCalledWith({ view: 'Connect' });
    });

    it('closes the open dialogs before opening the wallet modal', () => {
        const close = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ close }));
        const { result } = renderHook(() => useConnectWallet());
        result.current.connect();
        expect(close).toHaveBeenCalledWith();
    });

    it('pins the wallet modal to the network of the DAO route', () => {
        useParamsSpy.mockReturnValue({ network: Network.BASE_MAINNET });
        const { result } = renderHook(() => useConnectWallet());
        result.current.connect();
        expect(switchNetworkSpy).toHaveBeenCalledWith(
            networkDefinitions[Network.BASE_MAINNET],
        );
    });

    it('does not switch network outside of a DAO route', () => {
        const { result } = renderHook(() => useConnectWallet());
        result.current.connect();
        expect(switchNetworkSpy).not.toHaveBeenCalled();
    });

    it('registers the callbacks as the pending request', () => {
        const onSuccess = jest.fn();
        const onError = jest.fn();
        const { result } = renderHook(() => useConnectWallet());
        result.current.connect({ onSuccess, onError });
        expect(connectWalletRequest.get()).toEqual({
            onSuccess,
            onError,
            isModalOpened: false,
        });
    });

    it('keeps the opening of the wallet modal on the request', () => {
        const modalOpening = Promise.resolve();
        openSpy.mockReturnValue(modalOpening);
        const { result } = renderHook(() => useConnectWallet());
        result.current.connect();
        expect(connectWalletRequest.get()?.modalOpening).toBe(modalOpening);
    });

    it('replaces the pending request on a new connect', () => {
        const firstOnSuccess = jest.fn();
        const secondOnSuccess = jest.fn();
        const { result } = renderHook(() => useConnectWallet());
        result.current.connect({ onSuccess: firstOnSuccess });
        result.current.connect({ onSuccess: secondOnSuccess });
        expect(connectWalletRequest.get()?.onSuccess).toBe(secondOnSuccess);
    });

    it('keeps the request after the caller unmounts', () => {
        const onSuccess = jest.fn();
        const { result, unmount } = renderHook(() => useConnectWallet());
        result.current.connect({ onSuccess });
        unmount();
        expect(connectWalletRequest.get()?.onSuccess).toBe(onSuccess);
    });

    it('leaves an already open wallet modal and the dialogs untouched', () => {
        const close = jest.fn();
        const onSuccess = jest.fn();
        isOpenSpy.mockReturnValue(true);
        useDialogContextSpy.mockReturnValue(generateDialogContext({ close }));
        const { result } = renderHook(() => useConnectWallet());
        result.current.connect({ onSuccess });
        expect(openSpy).not.toHaveBeenCalled();
        expect(close).not.toHaveBeenCalled();
        expect(connectWalletRequest.get()?.onSuccess).toBe(onSuccess);
    });
});
