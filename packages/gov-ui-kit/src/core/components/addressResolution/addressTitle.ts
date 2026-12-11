import {
    type AddressNameSource,
    canBeTitle,
    checkLabel,
    type IAddressName,
    warnDroppedOverride,
} from './addressLabelUtils';
import type { AddressResolutionStore, IResolvedName } from './addressResolutionStore';

/**
 * The name an address shows first: one of its resolved names, or one given by the caller, with the source the caller
 * gave it (`givenSource`).
 */
export type IAddressTitle = Pick<IResolvedName, 'label' | 'warnings'> &
    Partial<IResolvedName> & { givenSource?: AddressNameSource };

export const isResolvedName = (name?: IAddressTitle): name is IResolvedName => name?.source != null;

/**
 * A given name passes the checks of a saved name: safe to show, and not looking like an address. One that fails is
 * dropped, with a warning for developers naming the `caller`, so the resolved names show instead.
 */
export const checkGivenName = (name: IAddressName | undefined, caller: string): IAddressTitle | undefined => {
    if (name == null) {
        return undefined;
    }

    const result = checkLabel({ label: name.label });

    if (!result.ok) {
        warnDroppedOverride(caller, 'name', name.label);
    }

    return result.ok ? { label: name.label, warnings: result.warnings, givenSource: name.source } : undefined;
};

/**
 * The one rule for the name an address shows first, in a widget or as text: your own name on this network or all
 * networks, else the given name, else the first resolved name that can be a title (`canBeTitle`: never a name from
 * another workspace). A given name that reads like such a resolved name, ignoring case, is that name, with its source;
 * any other given name stands on its own (`givenName`), checked as a resolved name is (`same-name-as-yours` included).
 */
export const getAddressTitle = (params: {
    names: IResolvedName[];
    // The given name, already through `checkGivenName`.
    given?: IAddressTitle;
    address?: string;
    store?: AddressResolutionStore | null;
}) => {
    const { names, given, address, store } = params;
    const match = names.find((name) => canBeTitle(name) && name.label.toLowerCase() === given?.label.toLowerCase());
    let givenName: IAddressTitle | undefined;

    if (given != null && match == null) {
        const isYourNameElsewhere = address != null && store?.isYourNameForAnotherAddress(given.label, address);
        givenName = isYourNameElsewhere ? { ...given, warnings: [...given.warnings, 'same-name-as-yours'] } : given;
    }

    // The names are already those of this network or of all networks.
    const ownName = names.find((name) => name.source === 'workspace');
    const title: IAddressTitle | undefined = ownName ?? match ?? givenName ?? names.find(canBeTitle);

    return { title, givenName, ownName };
};
