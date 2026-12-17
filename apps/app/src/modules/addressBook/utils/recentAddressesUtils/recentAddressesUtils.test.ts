import { zeroAddress } from 'viem';
import { ANY_ADDR } from '@/modules/settings/constants/permissionSentinels';
import {
    maxRecentPerNetwork,
    recentAddressesStorageKey,
    recentAddressesUtils,
} from './recentAddressesUtils';

describe('recentAddressesUtils', () => {
    const a = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
    const b = '0x865F1f2c83b0ee4a9116dA01BCc1e2661086E089';
    const addressAt = (index: number) =>
        `0x${(index + 1).toString(16).padStart(40, '0')}`;

    const store = (value: unknown) =>
        localStorage.setItem(recentAddressesStorageKey, JSON.stringify(value));

    afterEach(() => {
        localStorage.clear();
        jest.restoreAllMocks();
    });

    it('records an address in checksum format at the top of its network, with no name', () => {
        recentAddressesUtils.record(a.toLowerCase(), 1);
        recentAddressesUtils.record(b, 1);

        expect(recentAddressesUtils.read()).toEqual([
            { address: b, chainId: 1 },
            { address: a, chainId: 1 },
        ]);
        expect(localStorage.getItem(recentAddressesStorageKey)).not.toContain(
            'name',
        );
    });

    it('moves a known address to the top, whatever its case, once per network', () => {
        recentAddressesUtils.record(a, 1);
        recentAddressesUtils.record(b, 1);
        recentAddressesUtils.record(a.toUpperCase().replace('0X', '0x'), 1);
        recentAddressesUtils.record(a, 137);

        expect(recentAddressesUtils.read()).toEqual([
            { address: a, chainId: 137 },
            { address: a, chainId: 1 },
            { address: b, chainId: 1 },
        ]);
    });

    it(`keeps the ${maxRecentPerNetwork.toString()} newest per network`, () => {
        for (let index = 0; index < maxRecentPerNetwork + 2; index++) {
            recentAddressesUtils.record(addressAt(index), 1);
        }
        recentAddressesUtils.record(a, 137);

        const recents = recentAddressesUtils.read();
        const mainnet = recents.filter((recent) => recent.chainId === 1);
        expect(mainnet).toHaveLength(maxRecentPerNetwork);
        expect(mainnet[0]).toEqual({
            address: addressAt(maxRecentPerNetwork + 1),
            chainId: 1,
        });
        expect(recents).toContainEqual({ address: a, chainId: 137 });
    });

    it.each([
        ['an invalid address', 'not-an-address', 1],
        ['the zero address', zeroAddress, 1],
        ['a permission sentinel', ANY_ADDR, 1],
        ['network 0', a, 0],
    ])('records nothing for %s', (_, address, chainId) => {
        recentAddressesUtils.record(address, chainId);
        expect(recentAddressesUtils.read()).toEqual([]);
    });

    it('removes an address from its network only', () => {
        recentAddressesUtils.record(a, 1);
        recentAddressesUtils.record(a, 137);
        recentAddressesUtils.remove(a.toLowerCase(), 1);

        expect(recentAddressesUtils.read()).toEqual([
            { address: a, chainId: 137 },
        ]);
    });

    it.each([
        ['bad JSON', '{oops'],
        ['an object', '{"address":"0x"}'],
    ])('reads no recent addresses from %s', (_, raw) => {
        localStorage.setItem(recentAddressesStorageKey, raw);
        expect(recentAddressesUtils.read()).toEqual([]);
    });

    it('drops malformed, unchecksummed, sentinel, repeated and extra entries of a stored list', () => {
        store([
            null,
            42,
            { address: a },
            { address: a, chainId: '1' },
            { address: a.toLowerCase(), chainId: 1 },
            { address: zeroAddress, chainId: 1 },
            { address: b, chainId: 0 },
            { address: a, chainId: 1, name: 'Planted' },
            { address: a, chainId: 1 },
            ...Array.from({ length: maxRecentPerNetwork }, (_, index) => ({
                address: addressAt(index),
                chainId: 1,
            })),
        ]);

        const recents = recentAddressesUtils.read();
        expect(recents[0]).toEqual({ address: a, chainId: 1 });
        expect(recents).toHaveLength(maxRecentPerNetwork);
    });

    it('gives no recent addresses and throws nothing when the storage fails', () => {
        jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error('full');
        });

        expect(() => recentAddressesUtils.record(a, 1)).not.toThrow();
        expect(recentAddressesUtils.read()).toEqual([]);
    });

    it('tells its subscribers of a change in this tab and of a change of its key in another tab', () => {
        const listener = jest.fn();
        const unsubscribe = recentAddressesUtils.subscribe(listener);

        recentAddressesUtils.record(a, 1);
        expect(listener).toHaveBeenCalledTimes(1);

        window.dispatchEvent(
            new StorageEvent('storage', { key: recentAddressesStorageKey }),
        );
        window.dispatchEvent(new StorageEvent('storage', { key: 'other' }));
        expect(listener).toHaveBeenCalledTimes(2);

        unsubscribe();
        recentAddressesUtils.record(b, 1);
        expect(listener).toHaveBeenCalledTimes(2);
    });
});
