'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { recentAddressesUtils } from '../../utils/recentAddressesUtils';

// No storage on the server: no recent addresses.
const getServerSnapshot = () => null;

/**
 * The addresses last used in an address field on this device, newest first, kept in step with other tabs.
 */
export const useRecentAddresses = () => {
    const snapshot = useSyncExternalStore(
        recentAddressesUtils.subscribe,
        recentAddressesUtils.getSnapshot,
        getServerSnapshot,
    );

    return useMemo(() => recentAddressesUtils.read(snapshot), [snapshot]);
};
