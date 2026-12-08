import type { Meta, StoryObj } from '@storybook/react-vite';
import { ValueBox } from './valueBox';

const address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

const meta: Meta<typeof ValueBox> = {
    title: 'Core/ValueBox',
    component: ValueBox,
    args: { value: address, copyLabel: 'Copy address' },
    decorators: [
        (Story) => (
            <div className="w-80">
                <Story />
            </div>
        ),
    ],
};

type Story = StoryObj<typeof ValueBox>;

/**
 * A full address on one line, with its copy button: a narrower box scrolls it sideways.
 */
export const Default: Story = {};

/**
 * With `href`, a button after the box opens that page in a new tab, such as its block explorer page.
 */
export const Linked: Story = { args: { href: `https://etherscan.io/address/${address}` } };

export default meta;
