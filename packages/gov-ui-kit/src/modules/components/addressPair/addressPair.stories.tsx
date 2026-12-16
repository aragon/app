import type { Meta, StoryObj } from '@storybook/react-vite';
import { AddressResolutionProvider, addressEntryKey } from '../../../core';
import { AddressPair } from './addressPair';

const meta: Meta<typeof AddressPair> = {
    title: 'Modules/AddressPair',
    component: AddressPair,
};

type Story = StoryObj<typeof AddressPair>;

/**
 * Default usage example of the AddressPair component: the sender and recipient of a transfer.
 */
export const Default: Story = {
    args: {
        from: { address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045' },
        to: { address: '0x168dAa4529bf88369ac8c1ABA5A2ad8CF2A61Fb9' },
        chainId: 1,
    },
    // Names come from the address resolution service, as in an app that mounts the provider.
    decorators: [
        (Story) => (
            <AddressResolutionProvider
                entries={
                    new Map([
                        [
                            addressEntryKey('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045', 0),
                            [{ label: 'vitalik.eth', source: 'ens' }],
                        ],
                    ])
                }
            >
                <Story />
            </AddressResolutionProvider>
        ),
    ],
};

/**
 * Usage example with custom captions: an owner replaced by another one.
 */
export const CustomLabels: Story = {
    args: {
        from: { address: '0x95222290DD7278Aa3Ddd389Cc1E1d165CC4BAfe5' },
        to: { address: '0x47ca69389783E0ab6B7297318F89B51c80D63bc7' },
        fromLabel: 'Removed',
        toLabel: 'Added',
        chainId: 1,
    },
};

export default meta;
