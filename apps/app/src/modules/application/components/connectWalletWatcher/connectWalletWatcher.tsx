'use client';

import { useAppKitState } from '@reown/appkit/react';
import { useEffect } from 'react';
import { connectWalletRequest } from '../../hooks/useConnectWallet';
import { useWalletAccount } from '../../hooks/useWalletAccount';
import { useWalletConnected } from '../../hooks/useWalletConnected';

/**
 * Settles the request of `useConnectWallet`: `onSuccess` once the wallet connects, `onError` once the wallet modal
 * has opened and closed again with no wallet connected. Mounted once in the providers, so a request outlives the
 * component that started it.
 */
export const ConnectWalletWatcher: React.FC = () => {
    const { open: isModalOpen } = useAppKitState();
    const isConnected = useWalletConnected();
    const { address, isConnecting, isReconnecting } = useWalletAccount();

    // wagmi holds or is reaching an account that AppKit has not reported yet, e.g. when the modal closes right
    // after the wallet approved the connection, or while the wallet still shows a request after the modal closed.
    const isWalletSettling = address != null || isConnecting || isReconnecting;

    useEffect(() => {
        const request = connectWalletRequest.get();

        if (request == null) {
            return;
        }

        if (isConnected) {
            connectWalletRequest.clear();
            request.onSuccess?.();
            return;
        }

        if (isModalOpen) {
            request.isModalOpened = true;
            return;
        }

        if (request.isModalOpened && !isWalletSettling) {
            connectWalletRequest.clear();
            request.onError?.();
        }
    }, [isConnected, isModalOpen, isWalletSettling]);

    return null;
};
