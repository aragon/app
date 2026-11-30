import { renderHook } from '@testing-library/react';
import * as UseConnectWallet from '../useConnectWallet';
import * as UseWalletConnected from '../useWalletConnected';
import { useConnectedWalletGuard } from './useConnectedWalletGuard';

describe('useConnectedWalletGuard hook', () => {
    const useConnectWalletSpy = jest.spyOn(
        UseConnectWallet,
        'useConnectWallet',
    );
    const useWalletConnectedSpy = jest.spyOn(
        UseWalletConnected,
        'useWalletConnected',
    );

    afterEach(() => {
        useConnectWalletSpy.mockReset();
        useWalletConnectedSpy.mockReset();
    });

    describe('result', () => {
        it('reflects the connection state from useWalletConnected', () => {
            useConnectWalletSpy.mockReturnValue({ connect: jest.fn() });
            useWalletConnectedSpy.mockReturnValue(true);
            const { result } = renderHook(() => useConnectedWalletGuard());
            expect(result.current.result).toBe(true);
        });
    });

    describe('check', () => {
        it('calls onSuccess and does not connect when connected', () => {
            const connect = jest.fn();
            const onSuccess = jest.fn();
            useConnectWalletSpy.mockReturnValue({ connect });
            useWalletConnectedSpy.mockReturnValue(true);
            const { result } = renderHook(() =>
                useConnectedWalletGuard({ onSuccess }),
            );
            result.current.check();
            expect(onSuccess).toHaveBeenCalledTimes(1);
            expect(connect).not.toHaveBeenCalled();
        });

        it('connects the wallet with the callbacks when disconnected', () => {
            const connect = jest.fn();
            const onSuccess = jest.fn();
            const onError = jest.fn();
            useConnectWalletSpy.mockReturnValue({ connect });
            useWalletConnectedSpy.mockReturnValue(false);
            const { result } = renderHook(() =>
                useConnectedWalletGuard({ onSuccess, onError }),
            );
            result.current.check();
            expect(onSuccess).not.toHaveBeenCalled();
            expect(connect).toHaveBeenCalledWith({ onError, onSuccess });
        });

        it('prefers per-call callbacks over hook-level callbacks', () => {
            const hookOnSuccess = jest.fn();
            const callOnSuccess = jest.fn();
            useConnectWalletSpy.mockReturnValue({ connect: jest.fn() });
            useWalletConnectedSpy.mockReturnValue(true);
            const { result } = renderHook(() =>
                useConnectedWalletGuard({ onSuccess: hookOnSuccess }),
            );
            result.current.check({ onSuccess: callOnSuccess });
            expect(callOnSuccess).toHaveBeenCalledTimes(1);
            expect(hookOnSuccess).not.toHaveBeenCalled();
        });

        it('passes per-call callbacks over hook-level callbacks to connect', () => {
            const connect = jest.fn();
            const hookOnError = jest.fn();
            const callOnError = jest.fn();
            useConnectWalletSpy.mockReturnValue({ connect });
            useWalletConnectedSpy.mockReturnValue(false);
            const { result } = renderHook(() =>
                useConnectedWalletGuard({ onError: hookOnError }),
            );
            result.current.check({ onError: callOnError });
            expect(connect).toHaveBeenCalledWith({
                onError: callOnError,
                onSuccess: undefined,
            });
        });
    });
});
