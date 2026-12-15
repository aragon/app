import { useContext, useMemo } from 'react';
import { addressUtils } from '../../utils';
import { formatShortAddress } from './addressLabelUtils';
import { AddressResolutionContext } from './addressResolutionProvider';
import type { AddressResolutionStore } from './addressResolutionStore';
import { checkGivenName, getAddressTitle, type IAddressTitle } from './addressTitle';
import { type IAddressItem, type IResolvedAddress, useResolveAddresses } from './useResolveAddress';

export interface IUseResolveAddressTextOptions {
    /**
     * Returns the full checksummed address instead of the short one when there is no label, as `AddressOutput` does
     * with the same prop.
     * @default false
     */
    showCompleteAddress?: boolean;
}

// A name as plain text, or nothing when it needs a warning: plain text has no room for one.
const getNameText = (name: IAddressTitle | undefined) => {
    const needsWarning = name?.warnings.some((warning) =>
        ['invalid-label', 'address-like-name', 'same-name-as-yours'].includes(warning),
    );

    if (name == null || needsWarning) {
        return undefined;
    }

    return name.label;
};

export interface IAddressTextItem extends IAddressItem {
    /**
     * The name the caller knows for the address, as `name` on `AddressOutput`: it comes first unless you have a saved
     * name for the address.
     */
    name?: string;
}

/**
 * The text of one address its caller resolved itself (`useResolveAddresses`), as `useResolveAddressTexts` gives it.
 */
export const getResolvedAddressText = (
    resolved: IResolvedAddress | undefined,
    item: IAddressTextItem | undefined,
    store: AddressResolutionStore | null,
): string | undefined => {
    const { address, name } = item ?? {};
    const { title } = getAddressTitle({
        names: resolved?.names ?? [],
        given: checkGivenName(name == null ? undefined : { label: name }, 'useResolveAddressTexts'),
        address,
        store,
    });

    return getNameText(title);
};

/**
 * The names of many addresses as plain text, undefined for an address with none, for places that build text for a list
 * at once (tab labels, select options). Each is the text form of what `AddressOutput` shows (see `getAddressTitle`),
 * left out when it needs a warning.
 */
export const useResolveAddressTexts = (items: readonly IAddressTextItem[]): (string | undefined)[] => {
    const store = useContext(AddressResolutionContext);
    const results = useResolveAddresses(items);
    const names = items.map((item) => item.name).join('|');

    // biome-ignore lint/correctness/useExhaustiveDependencies: the results and the given names stand for the items.
    return useMemo(
        () => results.map((resolved, index) => getResolvedAddressText(resolved, items[index], store)),
        [results, names, store],
    );
};

/**
 * The name of an address as a string, for places that cannot draw a component (native select options, chart text, the
 * page title). It is the label, or the short address when there is no label, or one that needs a warning.
 */
export const useResolveAddressText = (
    address: string | undefined,
    chainId?: number,
    options?: IUseResolveAddressTextOptions,
): string => {
    const [text] = useResolveAddressTexts([{ address, chainId }]);

    if (text != null) {
        return text;
    }

    return options?.showCompleteAddress && address != null && addressUtils.isAddress(address)
        ? addressUtils.getChecksum(address)
        : formatShortAddress(address);
};
