import {
    AddressOutput,
    AddressResolutionProvider,
    addressEntryKey,
    addressUtils,
} from '@aragon/gov-ui-kit';
import { screen, within } from '@testing-library/react';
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

// The name and the full address sit in one address widget: a few levels up from the name at most.
const maxLevelsToAddress = 3;

const findAddressContainer = (nameElement: HTMLElement, checksum: string) => {
    let node: HTMLElement | null = nameElement;

    for (let level = 0; node != null && level <= maxLevelsToAddress; level++) {
        if (node.textContent?.includes(checksum)) {
            return node;
        }
        node = node.parentElement;
    }

    return undefined;
};

/**
 * Asserts the layout of a decision surface: one address widget shows the name and the full address together, with no
 * edit button.
 */
export const expectNameAndFullAddress = (name: string, address: string) => {
    const checksum = addressUtils.getChecksum(address);
    const containers = screen
        .getAllByText(name)
        .map((element) => findAddressContainer(element, checksum))
        .filter((container) => container != null);

    expect(containers.length).toBeGreaterThan(0);

    for (const container of containers) {
        expect(
            within(container).queryByRole('button', {
                name: /Name this address/,
            }),
        ).not.toBeInTheDocument();
    }
};

/**
 * Matches a settings definition that shows the address through `AddressOutput`, linked to `href` when given.
 */
export const addressDefinition = (address: string, href?: string) =>
    expect.objectContaining({ type: AddressOutput, props: { address, href } });
