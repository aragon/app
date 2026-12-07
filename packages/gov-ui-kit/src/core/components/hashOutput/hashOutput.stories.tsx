import type { Meta, StoryObj } from '@storybook/react-vite';
import { AddressDisplayBoundary } from '../addressOutput';
import { HashOutput } from './hashOutput';

const meta: Meta<typeof HashOutput> = {
    title: 'Core/HashOutput',
    component: HashOutput,
};

type Story = StoryObj<typeof HashOutput>;

const hash = '0x0f65cf9878581d13e76ae6c76bfaa408e93d978a568dcf2b4e3d1f6a8fead728';

/**
 * The short form, with the popover of `AddressOutput`: titled "Value" ("Transaction" when `href` links to the transaction
 * of the value), it holds the full value and its copy button. Nothing is looked up.
 */
export const Default: Story = {
    args: { value: hash },
    render: (props) => (
        <div className="flex h-20 items-end">
            <HashOutput {...props} />
        </div>
    ),
};

/**
 * With `href`, the short form links to the block explorer; the popover opens on hover.
 */
export const Link: Story = {
    args: { value: hash, href: `https://etherscan.io/tx/${hash}` },
    render: (props) => (
        <div className="flex h-20 items-end">
            <HashOutput {...props} />
        </div>
    ),
};

/**
 * Where the user signs, the full value shows with its copy button.
 */
export const DecisionSurface: Story = {
    args: { value: hash },
    render: (props) => (
        <AddressDisplayBoundary>
            <HashOutput {...props} />
        </AddressDisplayBoundary>
    ),
};

export default meta;
