export {
    ADDRESS_TEXT_SEPARATOR,
    type AddressNameError,
    type AddressNameResult,
    type AddressSource,
    type AddressWarning,
    addressEntryKey,
    checkLabel,
    classifyAddressLike,
    formatAddressText,
    type IAddressEntry,
    isSafeToDisplay,
    normalizeName,
    truncateSourceLabel,
    validateName,
    warnDroppedOverride,
} from './addressLabelUtils';
export { AddressNetworkProvider, type IAddressNetworkProviderProps } from './addressNetworkProvider';
export {
    type AddressEditHandler,
    AddressResolutionProvider,
    type AddressResolver,
    type IAddressResolutionProviderProps,
} from './addressResolutionProvider';
export type { IResolvedAddress } from './addressResolutionStore';
export { useResolveAddress } from './useResolveAddress';
export {
    getResolvedAddressText,
    type IUseResolveAddressTextOptions,
    useResolveAddressText,
} from './useResolveAddressText';
