import type { Meta, StoryObj } from '@storybook/react-vite';
import { IconType } from '../../icon';
import { SegmentedControl } from '../segmentedControl';
import { SegmentedControlItem } from './segmentedControlItem';

const meta: Meta<typeof SegmentedControlItem> = {
    title: 'Core/Forms/SegmentedControlItem',
    component: SegmentedControlItem,
};

type Story = StoryObj<typeof SegmentedControlItem>;

/**
 * Default usage of the `SegmentedControlItem` component
 */
export const Default: Story = {
    render: (props) => (
        <SegmentedControl aria-label="Chart range" defaultValue="7d" name="range">
            <SegmentedControlItem label="7D" value="7d" />
            <SegmentedControlItem {...props} />
        </SegmentedControl>
    ),
    args: {
        value: '30d',
        label: '30D',
        disabled: false,
    },
};

/**
 * Usage of the `SegmentedControlItem` component with an icon: the label shows in a tooltip on hover
 */
export const Icon: Story = {
    render: (props) => (
        <SegmentedControl aria-label="Theme" defaultValue="system" name="theme">
            <SegmentedControlItem icon={IconType.MONITOR} label="Match device" value="system" />
            <SegmentedControlItem {...props} />
        </SegmentedControl>
    ),
    args: {
        value: 'light',
        label: 'Light',
        icon: IconType.SUN,
        disabled: false,
    },
};

export default meta;
