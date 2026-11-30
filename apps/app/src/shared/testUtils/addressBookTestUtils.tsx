import {
    AddressResolutionProvider,
    addressEntryKey,
    addressUtils,
} from '@aragon/gov-ui-kit';
import { screen } from '@testing-library/react';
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
            { label, source: 'workspace' as const },
        ]),
    );

    return (
        <AddressResolutionProvider entries={entries} onEdit={noOpEdit}>
            {children}
        </AddressResolutionProvider>
    );
};

/**
 * Asserts the layout of a decision surface: the name and the full address together, and no edit button.
 */
export const expectNameAndFullAddress = (name: string, address: string) => {
    expect(screen.getAllByText(name).length).toBeGreaterThan(0);
    expect(
        screen.getAllByText(addressUtils.getChecksum(address)).length,
    ).toBeGreaterThan(0);
    expect(
        screen.queryByRole('button', { name: /Name this address/ }),
    ).not.toBeInTheDocument();
};
