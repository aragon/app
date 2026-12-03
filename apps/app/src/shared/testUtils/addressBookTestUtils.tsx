import {
    AddressOutput,
    AddressResolutionProvider,
    addressEntryKey,
    addressUtils,
} from '@aragon/gov-ui-kit';
import { screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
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
 * Asserts how an address shows on a decision surface. Its layout is turned off for now (one switch in the kit's
 * `addressDisplayBoundary.tsx`), so the address shows as anywhere else: its name inline, and its full address in the
 * popover of that name. While the layout is off this does not prove the address sits under `AddressDisplayBoundary`:
 * `signingRoots.test.ts` checks that. Turning the layout back on means changing this back to assert the name and the
 * full address together in one widget.
 */
export const expectSigningAddress = async (name: string, address: string) => {
    const checksum = addressUtils.getChecksum(address);
    const trigger = (await screen.findAllByText(name))
        .map((element) =>
            element.closest<HTMLElement>('[data-address-trigger]'),
        )
        .find((element) => element != null);

    expect(trigger).toBeDefined();
    await userEvent.hover(trigger!);
    await waitFor(() =>
        expect(
            screen
                .getAllByRole('tooltip')
                .some((popover) => popover.textContent?.includes(checksum)),
        ).toBe(true),
    );
};

/**
 * Matches a settings definition that shows the address through `AddressOutput`, linked to `href` when given.
 */
export const addressDefinition = (address: string, href?: string) =>
    expect.objectContaining({ type: AddressOutput, props: { address, href } });
