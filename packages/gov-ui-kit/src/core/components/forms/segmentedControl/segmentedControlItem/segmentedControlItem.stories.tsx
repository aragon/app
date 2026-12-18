import type { Meta, StoryObj } from '@storybook/react-vite';
import { IconType } from '../../../icon';
import { SegmentedControl } from '..';

const meta: Meta<typeof SegmentedControl.Item> = {
    title: 'Core/Forms/SegmentedControl/SegmentedControl.Item',
    component: SegmentedControl.Item,
};

type Story = StoryObj<typeof SegmentedControl.Item>;

/**
 * Default usage of the `SegmentedControl.Item` component. The item is the only one of its segmented control here, so
 * it is the selected one.
 */
export const Default: Story = {
    render: (props) => (
        <SegmentedControl.Root aria-label="Chart range">
            <SegmentedControl.Item {...props} />
        </SegmentedControl.Root>
    ),
    args: {
        value: '30d',
        label: '30D',
        disabled: false,
    },
};

/**
 * Usage of the `SegmentedControl.Item` component with an icon: the icon replaces the label text, and the label shows
 * in a tooltip on hover.
 */
export const WithIcon: Story = {
    render: (props) => (
        <SegmentedControl.Root aria-label="Theme">
            <SegmentedControl.Item {...props} />
        </SegmentedControl.Root>
    ),
    args: {
        value: 'light',
        label: 'Light',
        icon: IconType.SUN,
        disabled: false,
    },
};

export default meta;
