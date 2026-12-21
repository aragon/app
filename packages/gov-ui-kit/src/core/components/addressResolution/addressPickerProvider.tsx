import { createContext, type ReactNode, useContext } from 'react';

export interface IAddressPickerRow {
    /**
     * The address of the row.
     */
    address: string;
    /**
     * Network of the name, 0 for every network. A row shows only in a field of its network, or for every network. The
     * name a row shows is read through the address resolution, as everywhere else.
     */
    chainId: number;
}

export interface IAddressPickerGroup {
    /**
     * Stable id of the group.
     */
    id: string;
    /**
     * Title of the group, such as the name of a workspace.
     */
    label: string;
    /**
     * Short text after the title, such as "Current workspace".
     */
    info?: string;
    /**
     * The group of the current workspace: a typed address it already names offers no "Add address".
     */
    isCurrent?: boolean;
    /**
     * Rows of the group, in the order shown.
     */
    rows: IAddressPickerRow[];
}

export interface IAddressPickerRecent {
    /**
     * The addresses last used in an address field, newest first.
     */
    rows: Pick<IAddressPickerRow, 'address' | 'chainId'>[];
    /**
     * Called with an address picked in a field, or a valid address a field was left with.
     */
    onRecord: (row: Pick<IAddressPickerRow, 'address' | 'chainId'>) => void;
    /**
     * Called to remove an address from the list.
     */
    onRemove: (row: Pick<IAddressPickerRow, 'address' | 'chainId'>) => void;
}

export interface IAddressPickerAddValue {
    /**
     * The typed full address, or the address of a typed ENS name.
     */
    address?: string;
    /**
     * The typed ENS name, or the typed text when it is not a piece of an address.
     */
    name?: string;
    /**
     * Network of the field.
     */
    chainId: number;
}

export interface IAddressPickerContext {
    /**
     * Groups of saved addresses, in the order shown.
     */
    groups: IAddressPickerGroup[];
    /**
     * The addresses last used, listed first.
     */
    recent?: IAddressPickerRecent;
    /**
     * Opens the form that names an address, filled with what was typed. Resolves with the saved address, which the
     * field then picks, or with undefined when it is closed. No "Add address" row without it.
     */
    onAdd?: (value: IAddressPickerAddValue) => Promise<string | undefined>;
}

const AddressPickerContext = createContext<IAddressPickerContext | undefined>(undefined);

export interface IAddressPickerProviderProps {
    /**
     * What the address fields below offer to pick from. Without it, an address field is a plain input.
     */
    value: IAddressPickerContext;
    children: ReactNode;
}

/**
 * Gives the address fields below a list to pick an address from: the addresses last used and the saved ones.
 */
export const AddressPickerProvider: React.FC<IAddressPickerProviderProps> = (props) => {
    const { value, children } = props;

    return <AddressPickerContext.Provider value={value}>{children}</AddressPickerContext.Provider>;
};

/**
 * What the nearest `AddressPickerProvider` offers, undefined without one.
 */
export const useAddressPicker = (): IAddressPickerContext | undefined => useContext(AddressPickerContext);
