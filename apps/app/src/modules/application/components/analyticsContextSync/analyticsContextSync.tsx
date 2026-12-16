'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { analyticsUtils } from '@/shared/utils/analyticsUtils';
import { useWalletAccount } from '../../hooks/useWalletAccount';
import { useWalletConnected } from '../../hooks/useWalletConnected';

/**
 * Keeps the connected wallet in the context of analytics events and sends the store-only events: `wallet_connect`
 * when a wallet connects (an automatic reconnect included) or changes to another address, `page_view` on every
 * pathname change, `app_resume` when the tab becomes visible after a long silence (`analyticsUtils.trackResume`).
 * The workspace part of the context is kept by `WorkspaceGate`.
 */
export const AnalyticsContextSync: React.FC = () => {
    const pathname = usePathname();
    const { address, chainId } = useWalletAccount();
    const isConnected = useWalletConnected();

    // Wallet the last `wallet_connect` was sent for; a ref, so the effect replayed by StrictMode does not send twice.
    const trackedWalletRef = useRef<string | undefined>(undefined);
    // Pathname the last `page_view` was sent for, for the same reason.
    const trackedPathnameRef = useRef<string | undefined>(undefined);

    const walletAddress =
        isConnected && address != null ? address.toLowerCase() : undefined;

    useEffect(() => {
        analyticsUtils.setContext({
            walletAddress,
            walletChainId: walletAddress != null ? chainId : undefined,
        });

        if (
            walletAddress != null &&
            walletAddress !== trackedWalletRef.current
        ) {
            analyticsUtils.trackStoreEvent('wallet_connect');
        }

        trackedWalletRef.current = walletAddress;
    }, [walletAddress, chainId]);

    // Declared after the wallet effect so the page view carries the wallet known at that time.
    useEffect(() => {
        if (pathname !== trackedPathnameRef.current) {
            trackedPathnameRef.current = pathname;
            analyticsUtils.trackStoreEvent('page_view');
        }
    }, [pathname]);

    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                analyticsUtils.trackResume();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () =>
            document.removeEventListener(
                'visibilitychange',
                handleVisibilityChange,
            );
    }, []);

    return null;
};
