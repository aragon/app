import { useContext, useMemo } from 'react';
import { addressUtils } from '../../utils';
import { useGukCoreContext } from '../gukCoreProvider';
import { formatAddressText, formatShortAddress } from './addressLabelUtils';
import { AddressNetworkContext } from './addressNetworkProvider';
import { AddressResolutionContext } from './addressResolutionProvider';
import { checkGivenName, getAddressTitle, type IAddressTitle, isResolvedName } from './addressTitle';
import { type IAddressItem, useResolveAddresses } from './useResolveAddress';

export interface IUseResolveAddressTextOptions {
    /**
     * Returns the full checksummed address instead of the short one when there is no label, as `AddressOutput` does
     * with the same prop.
     * @default false
     */
    showCompleteAddress?: boolean;
}

// A name as plain text, or nothing when it needs a warning: plain text has no room for one.
const getNameText = (name: IAddressTitle | undefined, selfReportedText: string) => {
    const needsWarning = name?.warnings.some((warning) =>
        ['invalid-label', 'address-like-name', 'other-network', 'same-name-as-yours'].includes(warning),
    );

    if (name == null || needsWarning) {
        return undefined;
    }

    const text = isResolvedName(name) ? formatAddressText(name) : name.label;

    return name.isSelfReported ? `${text} ${selfReportedText}` : text;
};

export interface IAddressTextItem extends IAddressItem {
    /**
     * The name the caller knows for the address, as `name` on `AddressOutput`: it comes first unless you have a saved
     * name for the address.
     */
    name?: string;
}

/**
 * The names of many addresses as plain text, undefined for an address with none, for places that build text for a list
 * at once (tab labels, select options). Each is the text form of what `AddressOutput` shows (see `getAddressTitle`),
 * left out when it needs a warning.
 */
export const useResolveAddressTexts = (items: readonly IAddressTextItem[]): (string | undefined)[] => {
    const store = useContext(AddressResolutionContext);
    const contextChainId = useContext(AddressNetworkContext);
    const { copy } = useGukCoreContext();
    const results = useResolveAddresses(items);
    const names = items.map((item) => item.name).join('|');

    // biome-ignore lint/correctness/useExhaustiveDependencies: the results and the given names stand for the items.
    return useMemo(
        () =>
            results.map((resolved, index) => {
                const { address, chainId, name } = items[index] ?? {};
                const { title } = getAddressTitle({
                    names: resolved.names,
                    given: checkGivenName(name, 'useResolveAddressTexts'),
                    address,
                    network: chainId ?? contextChainId,
                    store,
                });

                return getNameText(title, copy.addressOutput.selfReported);
            }),
        [results, names, contextChainId, store, copy],
    );
};

/**
 * The name of an address as a string, for places that cannot draw a component (native select options, chart text, the
 * page title). It is the label, `<workspace> › <label>` for a name from another workspace, `<label> (self-reported)`
 * for a name the entity chose for itself, or the short address when there is no label, or one that needs a warning.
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
