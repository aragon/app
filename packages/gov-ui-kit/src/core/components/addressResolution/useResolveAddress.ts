import { useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { addressUtils } from '../../utils';
import { AddressNetworkContext } from './addressNetworkProvider';
import { AddressResolutionContext } from './addressResolutionProvider';
import type { IResolvedAddress } from './addressResolutionStore';

const NOT_RESOLVED: IResolvedAddress = { names: [], isLoading: false };
const noop = () => () => undefined;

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

/**
 * Names of an address, best first, from the nearest `AddressResolutionProvider`. A known address answers at once; the
 * resolver of the app is asked once for all components, when no name is known or the full list is wanted, and again
 * when its answer is stale or failed. Without a provider nothing resolves.
 * @param address The address, or any other value, which resolves to nothing.
 * @param chainId The network of the address. Defaults to the one of the nearest `AddressNetworkProvider`.
 */
export const useResolveAddress = (
    address: string | undefined,
    chainId?: number,
    options?: IUseResolveAddressOptions,
): IResolvedAddress => {
    const store = useContext(AddressResolutionContext);
    const contextChainId = useContext(AddressNetworkContext);
    const network = chainId ?? contextChainId;
    const full = options?.full ?? false;
    const localOnly = options?.localOnly ?? false;

    const key = address != null && addressUtils.isAddress(address) ? address.toLowerCase() : undefined;

    const subscribe = useCallback(
        (listener: () => void) => (store != null && key != null ? store.subscribe(key, listener) : noop()),
        [store, key],
    );
    const version = useSyncExternalStore(
        subscribe,
        () => (store != null && key != null ? store.getVersion(key) : 0),
        () => 0,
    );

    // The version is the signal that the store changed for this address.
    // biome-ignore lint/correctness/useExhaustiveDependencies: see above.
    const result = useMemo(
        () => store?.get(key, network, full, localOnly) ?? NOT_RESOLVED,
        [store, key, network, full, localOnly, version],
    );

    // The version makes an address ask again after the resolver or the entries changed.
    // biome-ignore lint/correctness/useExhaustiveDependencies: see above.
    useEffect(() => {
        if (!localOnly && store != null && key != null && store.needsResolve(key, network, full)) {
            store.request(key);
        }
    }, [store, key, network, full, localOnly, version]);

    return result;
};
