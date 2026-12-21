import { addressUtils } from '@aragon/gov-ui-kit';
import { permissionEntityUtils } from '@/modules/settings/utils/permissionEntityUtils';

/**
 * An address last used in an address field: the address only, never a name, so a renamed or removed name shows at
 * once.
 */
export interface IRecentAddress {
    /**
     * The address, in checksum format.
     */
    address: string;
    /**
     * Network of the field it was used in.
     */
    chainId: number;
}

/**
 * Key of the recent addresses in the storage of the browser: a habit of this device, not workspace data.
 */
export const recentAddressesStorageKey = 'aragon-recent-addresses';

/**
 * Most recent addresses kept per network.
 */
export const maxRecentPerNetwork = 5;

class RecentAddressesUtils {
    private listeners = new Set<() => void>();

    /**
     * Calls the listener when the list changes, in this tab or another one. Returns the unsubscribe function.
     */
    subscribe = (listener: () => void) => {
        const handleStorage = (event: StorageEvent) => {
            // A null key means the storage was cleared.
            if (event.key === recentAddressesStorageKey || event.key === null) {
                listener();
            }
        };

        this.listeners.add(listener);
        window.addEventListener('storage', handleStorage);

        return () => {
            this.listeners.delete(listener);
            window.removeEventListener('storage', handleStorage);
        };
    };

    /**
     * The stored text of the list, which changes only when the list does: the snapshot a subscriber compares.
     */
    getSnapshot = (): string | null => {
        try {
            return window.localStorage.getItem(recentAddressesStorageKey);
        } catch {
            return null;
        }
    };

    /**
     * The recent addresses, newest first. The stored list is untrusted: anything malformed, a sentinel, an address
     * not in checksum format, a repeat or one over the limit of its network is dropped, never thrown on. A storage that
     * fails to read gives none.
     */
    read = (snapshot = this.getSnapshot()): IRecentAddress[] => {
        try {
            const parsed: unknown = JSON.parse(snapshot ?? '[]');
            return Array.isArray(parsed) ? this.clean(parsed) : [];
        } catch {
            return [];
        }
    };

    /**
     * Puts an address at the top of the list of its network, dropping the oldest past the limit. Nothing for an
     * invalid address, a sentinel or network 0.
     */
    record = (address: string, chainId: number) => {
        if (!this.isRecordable(address, chainId)) {
            return;
        }

        const entry = { address: addressUtils.getChecksum(address), chainId };
        this.write([
            entry,
            ...this.read().filter((recent) => !this.isSame(recent, entry)),
        ]);
    };

    /**
     * Removes an address from the list of its network.
     */
    remove = (address: string, chainId: number) => {
        this.write(
            this.read().filter(
                (recent) => !this.isSame(recent, { address, chainId }),
            ),
        );
    };

    private write = (recents: IRecentAddress[]) => {
        try {
            window.localStorage.setItem(
                recentAddressesStorageKey,
                JSON.stringify(this.clean(recents)),
            );
        } catch {
            // A storage that fails to write keeps no recent addresses: it is no error for the field.
            return;
        }

        for (const listener of this.listeners) {
            listener();
        }
    };

    private clean = (items: unknown[]): IRecentAddress[] => {
        const kept: IRecentAddress[] = [];

        for (const item of items) {
            const { address, chainId } = (item ??
                {}) as Partial<IRecentAddress>;
            const isValid =
                typeof address === 'string' &&
                typeof chainId === 'number' &&
                this.isRecordable(address, chainId) &&
                addressUtils.getChecksum(address) === address;
            const isKept =
                isValid &&
                !kept.some((recent) =>
                    this.isSame(recent, { address, chainId }),
                ) &&
                kept.filter((recent) => recent.chainId === chainId).length <
                    maxRecentPerNetwork;

            if (isKept) {
                kept.push({ address, chainId });
            }
        }

        return kept;
    };

    private isRecordable = (address: string, chainId: number) =>
        Number.isInteger(chainId) &&
        chainId > 0 &&
        addressUtils.isAddress(address) &&
        !permissionEntityUtils.isUnnameable(address);

    private isSame = (first: IRecentAddress, second: IRecentAddress) =>
        first.chainId === second.chainId &&
        first.address.toLowerCase() === second.address.toLowerCase();
}

export const recentAddressesUtils = new RecentAddressesUtils();
