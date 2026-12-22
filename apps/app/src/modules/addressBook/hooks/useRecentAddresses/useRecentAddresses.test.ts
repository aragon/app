import { act, renderHook } from '@testing-library/react';
import {
    recentAddressesStorageKey,
    recentAddressesUtils,
} from '../../utils/recentAddressesUtils';
import { useRecentAddresses } from './useRecentAddresses';

describe('useRecentAddresses hook', () => {
    const a = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

    afterEach(() => localStorage.clear());

    it('follows the list, in this tab and from another one', () => {
        const { result } = renderHook(() => useRecentAddresses());
        expect(result.current).toEqual([]);

        act(() => recentAddressesUtils.record(a, 1));
        expect(result.current).toEqual([{ address: a, chainId: 1 }]);

        act(() => {
            localStorage.setItem(recentAddressesStorageKey, '[]');
            window.dispatchEvent(
                new StorageEvent('storage', { key: recentAddressesStorageKey }),
            );
        });
        expect(result.current).toEqual([]);
    });
});
