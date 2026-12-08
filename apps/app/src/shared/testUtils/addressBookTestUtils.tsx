import {
    AddressOutput,
    AddressResolutionProvider,
    addressEntryKey,
} from '@aragon/gov-ui-kit';
import type { ReactNode } from 'react';

export interface IAddressBookWrapperProps {
    /**
     * Names saved for all networks, keyed by address.
     */
    names: Record<string, string>;
    children?: ReactNode;
}

const noOpEdit = () => undefined;

/**
 * An address book holding the given names, with the edit button turned on.
 */
export const AddressBookWrapper: React.FC<IAddressBookWrapperProps> = (
    props,
) => {
    const { names, children } = props;
    const entries = new Map(
        Object.entries(names).map(([address, label]) => [
            addressEntryKey(address, 0),
            [{ label, source: 'workspace' as const }],
        ]),
    );

    return (
        <AddressResolutionProvider entries={entries} onEdit={noOpEdit}>
            {children}
        </AddressResolutionProvider>
    );
};

/**
 * Matches a settings definition that shows the address through `AddressOutput`, linked to `href` when given: a row
 * labelled as an address shows the short address, its names in the popover.
 */
export const addressDefinition = (address: string, href?: string) =>
    expect.objectContaining({
        type: AddressOutput,
        props: { address, href, mode: 'address' },
    });
