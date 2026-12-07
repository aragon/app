import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { AddressResolutionProvider, addressEntryKey } from '../../../../../core';
import { MemberDataListItem } from '..';

// Names come from the address resolution service, as in an app that mounts the provider.
const withName =
    (name: string): Decorator =>
    (Story) => (
        <AddressResolutionProvider
            entries={
                new Map([
                    [
                        addressEntryKey('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045', 0),
                        [{ label: name, source: 'ens' }],
                    ],
                ])
            }
        >
            <Story />
        </AddressResolutionProvider>
    );

const meta: Meta<typeof MemberDataListItem.Structure> = {
    title: 'Modules/Member/MemberDataListItem/MemberDataListItem.Structure',
    component: MemberDataListItem.Structure,
    parameters: {
        design: {
            type: 'figma',
            url: 'https://www.figma.com/file/ISSDryshtEpB7SUSdNqAcw/branch/P0GeJKqILL7UXvaqu5Jj7V/Governance-UI-Kit?type=design&node-id=14385%3A30819&mode=dev',
        },
    },
};

type Story = StoryObj<typeof MemberDataListItem.Structure>;

/**
 * Default usage example of the MemberDataList module component.
 */
export const Default: Story = {
    args: {
        address: '0x1234567890123456789012345678901234567890',
    },
};

/**
 * Example of the MemberDataList module component with a TokenVoting member without voting power.
 */
export const TokenMemberWithoutVotingPower: Story = {
    args: {
        address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        tokenAmount: 0,
    },
};

/**
 * Example of the MemberDataList module component with a TokenVoting member with voting power.
 */
export const TokenMemberWithVotingPower: Story = {
    args: {
        address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        delegationCount: 0,
        tokenAmount: 4820,
    },
};

/**
 * Example of the MemberDataList module component with complete props.
 */
export const Complete: Story = {
    args: {
        isDelegate: true,
        address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        delegationCount: 9,
        tokenAmount: 13_370,
        tokenSymbol: 'PDC',
    },
    decorators: [withName('vitalik.eth')],
};

/**
 * The item stays a whole-row link while AddressOutput keeps its reveal and copy controls outside the link.
 */
export const InteractiveItem: Story = {
    args: {
        address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        href: '/members/vitalik.eth',
        onClick: () => undefined,
    },
    decorators: [withName('vitalik.eth')],
};

/**
 * Keeps the address label and copy control inside a narrow card.
 */
export const LongEnsName: Story = {
    args: {
        address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        href: '/members/michiganblockchain.eth',
    },
    decorators: [withName('michiganblockchain.eth')],
};

export default meta;
