import { createContext, type ReactNode, useLayoutEffect, useMemo, useState } from 'react';
import type { IAddressEntry } from './addressLabelUtils';
import { AddressResolutionStore, type AddressResolver } from './addressResolutionStore';

export type { AddressResolver, IAddressEntry };

export const AddressResolutionContext = createContext<AddressResolutionStore | null>(null);

/**
 * Called by the edit button, to name an address. Its presence turns the edit button on.
 */
export type AddressEditHandler = (address: string, chainId?: number) => void;

/**
 * Draws the avatar of an address, left of the title of its popover.
 */
export type AddressAvatarRenderer = (address: string, chainId?: number) => ReactNode;

/**
 * The block explorer page of an address on a network, or nothing when the network has no explorer.
 */
export type AddressExplorerUrlBuilder = (address: string, chainId: number) => string | undefined;

// What the app adds to every address popover: its avatar, its edit button and the explorer link of its full address.
export const AddressPopoverContext = createContext<{
    onEdit?: AddressEditHandler;
    canEdit?: (address: string) => boolean;
    renderAvatar?: AddressAvatarRenderer;
    buildExplorerUrl?: AddressExplorerUrlBuilder;
}>({});

export interface IAddressResolutionProviderProps {
    /**
     * Names of known addresses, keyed by `addressEntryKey(address, chainId)`, with chain id `0` for all networks. A key
     * holds every name the app has for it: the kit orders them by source (`ADDRESS_SOURCE_TIERS`), then keeps the order
     * of the list, so the app sorts the names of one source (other workspaces newest first).
     */
    entries?: ReadonlyMap<string, readonly IAddressEntry[]>;
    /**
     * Called for an address with no known name, or whose full list is shown (a popover, the form that names it). Keep
     * the function stable: a new one clears what was resolved. Resolve an empty list for no name, reject for a failed
     * lookup. An answer is kept for 10 minutes; a failure, or 10 seconds without an answer, is asked again when the
     * address is next shown after a minute.
     */
    resolve?: AddressResolver;
    /**
     * Turns the edit button on, in every address popover.
     */
    onEdit?: AddressEditHandler;
    /**
     * Whether an address can be named, when `onEdit` is set: the popover of one that cannot has no edit button (an
     * address that stands for no address or for any). Every address by default.
     */
    canEdit?: (address: string) => boolean;
    /**
     * Draws the avatar of an address left of its popover title, with the address and its network. The kit cannot draw
     * it itself (its core has no avatar of an address). No avatar by default.
     */
    renderAvatar?: AddressAvatarRenderer;
    /**
     * Links the full address in the popover to its block explorer page on the network of the address. The kit cannot
     * build it itself (its core has no chain data). No link by default, or when the network is not known.
     */
    buildExplorerUrl?: AddressExplorerUrlBuilder;
    children: ReactNode;
}

/**
 * Gives the widgets below it the names of addresses. The nearest provider wins. The app owns the data, the kit renders it.
 */
export const AddressResolutionProvider: React.FC<IAddressResolutionProviderProps> = (props) => {
    const { entries, resolve, onEdit, canEdit, renderAvatar, buildExplorerUrl, children } = props;
    const popover = useMemo(
        () => ({ onEdit, canEdit, renderAvatar, buildExplorerUrl }),
        [onEdit, canEdit, renderAvatar, buildExplorerUrl],
    );

    const [store] = useState(() => new AddressResolutionStore(entries, resolve));

    // Before paint, so a change of the app data never shows a frame of old names.
    useLayoutEffect(() => store.setEntries(entries), [store, entries]);
    useLayoutEffect(() => store.setResolver(resolve), [store, resolve]);

    return (
        <AddressResolutionContext.Provider value={store}>
            <AddressPopoverContext.Provider value={popover}>{children}</AddressPopoverContext.Provider>
        </AddressResolutionContext.Provider>
    );
};
