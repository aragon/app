import { useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { addressUtils } from '../../utils';
import { canBeTitle } from './addressLabelUtils';
import { AddressNetworkContext } from './addressNetworkProvider';
import { AddressResolutionContext } from './addressResolutionProvider';
import type { IResolvedAddress } from './addressResolutionStore';

const NOT_RESOLVED: IResolvedAddress = { names: [], isLoading: false };

export interface IUseResolveAddressOptions {
    /**
     * Asks the resolver of the app even when a name is known, for places that show every name of the address (a
     * popover, the form that names it). Otherwise it is asked only when no name is known.
     * @default false
     */
    full?: boolean;
    /**
     * Never asks the resolver; reads the app's names and any answer already held. Nothing is loading.
     * @default false
     */
    localOnly?: boolean;
}

export interface IAddressItem {
    /**
     * The address, or any other value, which resolves to nothing.
     */
    address: string | undefined;
    /**
     * The network of the address. Defaults to the one of the nearest `AddressNetworkProvider`.
     */
    chainId?: number;
}

const keyOf = (address?: string) =>
    address != null && addressUtils.isAddress(address) ? address.toLowerCase() : undefined;

/**
 * Names of many addresses, best first for each, from the nearest `AddressResolutionProvider`, with one subscription
 * for the whole list. A known address answers at once; the resolver of the app is asked once for all components, when
 * no name is known or the full list is wanted, and again when its answer is stale or failed. Without a provider
 * nothing resolves.
 */
export const useResolveAddresses = (
    items: readonly IAddressItem[],
    options?: IUseResolveAddressOptions,
): IResolvedAddress[] => {
    const store = useContext(AddressResolutionContext);
    const contextChainId = useContext(AddressNetworkContext);
    const full = options?.full ?? false;
    const localOnly = options?.localOnly ?? false;

    // The list as a string: a new array with the same items is the same list.
    const signature = items.map(({ address, chainId }) => `${keyOf(address)}:${chainId ?? contextChainId}`).join('|');
    // biome-ignore lint/correctness/useExhaustiveDependencies: the signature stands for the items.
    const keys = useMemo(
        () => [...new Set(items.map(({ address }) => keyOf(address)))].filter((key) => key != null),
        [signature],
    );

    const subscribe = useCallback(
        (listener: () => void) => {
            const unsubscribes = store == null ? [] : keys.map((key) => store.subscribe(key, listener));
            return () => {
                for (const unsubscribe of unsubscribes) {
                    unsubscribe();
                }
            };
        },
        [store, keys],
    );
    // The versions are the signal that the store changed for these addresses.
    const version = useSyncExternalStore(
        subscribe,
        () => (store == null ? '' : keys.map((key) => store.getVersion(key)).join()),
        () => '',
    );

    // biome-ignore lint/correctness/useExhaustiveDependencies: the signature and the version stand for the items.
    const results = useMemo(
        () =>
            items.map(
                ({ address, chainId }) =>
                    store?.get(keyOf(address), chainId ?? contextChainId, full, localOnly) ?? NOT_RESOLVED,
            ),
        [store, signature, contextChainId, full, localOnly, version],
    );

    // The version makes an address ask again after the resolver or the entries changed.
    // biome-ignore lint/correctness/useExhaustiveDependencies: the signature stands for the items.
    useEffect(() => {
        for (const { address, chainId } of items) {
            const key = keyOf(address);
            if (
                !localOnly &&
                store != null &&
                key != null &&
                store.needsResolve(key, chainId ?? contextChainId, full)
            ) {
                store.request(key);
            }
        }
    }, [store, signature, contextChainId, full, localOnly, version]);

    return results;
};

/**
 * Names of an address, best first: `useResolveAddresses` for one address.
 * @param address The address, or any other value, which resolves to nothing.
 * @param chainId The network of the address. Defaults to the one of the nearest `AddressNetworkProvider`.
 */
export const useResolveAddress = (
    address: string | undefined,
    chainId?: number,
    options?: IUseResolveAddressOptions,
): IResolvedAddress => useResolveAddresses([{ address, chainId }], options)[0] ?? NOT_RESOLVED;

/**
 * A name to show only when nothing else names the address, such as the verified name of a contract (the contract of
 * a DAO is named "DAO", a type word): undefined while the names load or when the address has one it can show. Pass the result as
 * `name` to `AddressOutput`.
 */
export const useFallbackName = (address: string | undefined, chainId: number | undefined, fallback?: string) => {
    const { names, isLoading } = useResolveAddress(address, chainId);

    return !names.some(canBeTitle) && !isLoading ? fallback || undefined : undefined;
};

/**
 * Whether a name the address does not get from you (a contract's verified name) reads like one of your saved names for
 * a different address: show the `same-name-as-yours` warning beside it.
 * @param name The name shown for the address.
 * @param address The address it names.
 */
export const useIsYourNameElsewhere = (name: string | undefined, address: string | undefined) => {
    const store = useContext(AddressResolutionContext);
    // Subscribes to the names of the address, so the warning follows when your saved names change.
    useResolveAddress(address, undefined, { localOnly: true });

    return name != null && address != null && store?.isYourNameForAnotherAddress(name, address) === true;
};
