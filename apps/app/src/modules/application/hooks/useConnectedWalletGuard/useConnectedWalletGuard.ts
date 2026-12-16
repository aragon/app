import { useCallback } from 'react';
import { useConnectWallet } from '../useConnectWallet';
import { useWalletConnected } from '../useWalletConnected';

export interface IUseConnectedWalletGuardParams {
    /**
     * Callback called when the user successfully connects their wallet.
     */
    onSuccess?: () => void;
    /**
     * Callback called when the user does not connect their wallet.
     */
    onError?: () => void;
}

export const useConnectedWalletGuard = (
    params?: IUseConnectedWalletGuardParams,
) => {
    const { onSuccess, onError } = params ?? {};

    const isConnected = useWalletConnected();
    const { connect } = useConnectWallet();

    const checkWalletConnected = useCallback(
        (functionParams?: Partial<IUseConnectedWalletGuardParams>) => {
            const callbacks = { onError, onSuccess, ...functionParams };

            if (isConnected) {
                callbacks.onSuccess?.();
                return;
            }

            connect(callbacks);
        },
        [connect, onSuccess, onError, isConnected],
    );

    return { check: checkWalletConnected, result: isConnected };
};
