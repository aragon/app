import { addressUtils } from '../../utils';
import { useGukCoreContext } from '../gukCoreProvider';
import { formatAddressText, formatShortAddress } from './addressLabelUtils';
import type { IResolvedAddress } from './addressResolutionStore';
import { useResolveAddress } from './useResolveAddress';

export interface IUseResolveAddressTextOptions {
    /**
     * Returns the full checksummed address instead of the short one when there is no label, as `AddressOutput` does
     * with the same prop.
     * @default false
     */
    showCompleteAddress?: boolean;
}

/**
 * The first name of a resolved address as plain text, or nothing when it has none that plain text can show. Plain text
 * has no room for a warning, so a name that fails the checks or comes from another network is left out. A name the
 * entity chose for itself ends with `selfReportedText`, the kit's `copy.addressOutput.selfReported`.
 */
export const getResolvedAddressText = (resolved: IResolvedAddress, selfReportedText: string): string | undefined => {
    const [title] = resolved.names;
    const needsWarning = title?.warnings.some((warning) =>
        ['invalid-label', 'address-like-name', 'other-network'].includes(warning),
    );

    if (title == null || needsWarning) {
        return undefined;
    }

    const text = formatAddressText(title);

    return title.isSelfReported ? `${text} ${selfReportedText}` : text;
};

/**
 * The name of an address as a string, for places that cannot draw a component (native select options, chart text, the
 * page title). It is the label, `<workspace> › <label>` for a name from another workspace, `<label> (self-reported)`
 * for a name the entity chose for itself, or the short address when there is no label, or one that needs a warning
 * (see `getResolvedAddressText`).
 */
export const useResolveAddressText = (
    address: string | undefined,
    chainId?: number,
    options?: IUseResolveAddressTextOptions,
): string => {
    const { copy } = useGukCoreContext();
    const text = getResolvedAddressText(useResolveAddress(address, chainId), copy.addressOutput.selfReported);

    if (text != null) {
        return text;
    }

    return options?.showCompleteAddress && address != null && addressUtils.isAddress(address)
        ? addressUtils.getChecksum(address)
        : formatShortAddress(address);
};
