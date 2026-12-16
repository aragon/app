import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { AddressResolutionProvider, addressEntryKey } from '../../../../../core';
import { VoteDataListItem } from '..';

const voterAddress = '0x1234567890123456789012345678901234567890';

// Names come from the address resolution service, as in an app that mounts the provider.
const withName =
    (name: string): Decorator =>
    (Story) => (
        <AddressResolutionProvider
            entries={new Map([[addressEntryKey(voterAddress, 0), [{ label: name, source: 'ens' }]]])}
        >
            <Story />
        </AddressResolutionProvider>
    );

const meta: Meta<typeof VoteDataListItem.Structure> = {
    title: 'Modules/Vote/VoteDataListItem/VoteDataListItem.Structure',
    component: VoteDataListItem.Structure,
    parameters: {
        design: {
            type: 'figma',
            url: 'https://www.figma.com/design/ISSDryshtEpB7SUSdNqAcw/Governance-UI-Kit?m=auto&node-id=17239-29368&t=peSiBlLobN0veIUU-1',
        },
    },
};

type Story = StoryObj<typeof VoteDataListItem.Structure>;

/**
 * Usage example of the VotesDataListItem module component for a token based vote.
 */
export const TokenVoting: Story = {
    args: {
        voter: { address: voterAddress },
        voteIndicator: 'yes',
        voteIndicatorDescription: 'to approve',
        votingPower: 1_230_000,
        tokenSymbol: 'PDC',
    },
    decorators: [withName('vitalik.eth')],
};

/**
 * Usage example of the VotesDataListItem module component for a token based vote in veto mode.
 */
export const TokenVotingVeto: Story = {
    args: {
        voter: { address: voterAddress },
        isVeto: true,
        voteIndicator: 'yes',
        voteIndicatorDescription: 'to veto',
        votingPower: 1_230_000,
        tokenSymbol: 'PDC',
    },
    decorators: [withName('vitalik.eth')],
};

/**
 * Usage example of the VotesDataListItem module component for a multisig vote.
 */
export const Multisig: Story = {
    args: {
        voter: { address: voterAddress },
        voteIndicator: 'approve',
    },
    decorators: [withName('vitalik.eth')],
};

/**
 * Usage example of the VotesDataListItem module component for a token based vote with large number and long ens name.
 */
export const TokenVotingLongNames: Story = {
    args: {
        voter: { address: voterAddress },
        voteIndicator: 'yes',
        voteIndicatorDescription: 'to approve',
        votingPower: 123_456_789,
        tokenSymbol: 'PDC',
    },
    decorators: [withName('theLongestEnsDomainEverThatWillTruncateWhenNeeded.eth')],
};

/**
 * The item stays a whole-row link while AddressOutput keeps its reveal and copy controls outside the link.
 */
export const InteractiveItem: Story = {
    args: {
        voter: { address: voterAddress },
        voteIndicator: 'yes',
        href: '/members/vitalik.eth',
    },
    decorators: [withName('vitalik.eth')],
};

export default meta;
