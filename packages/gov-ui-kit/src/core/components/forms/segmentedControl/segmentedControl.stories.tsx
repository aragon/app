import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { IconType } from '../../icon';
import { SegmentedControlItem } from '../segmentedControlItem';
import { SegmentedControl } from './segmentedControl';

const meta: Meta<typeof SegmentedControl> = {
    title: 'Core/Forms/SegmentedControl',
    component: SegmentedControl,
};

type Story = StoryObj<typeof SegmentedControl>;

/**
 * Default usage of the `SegmentedControl` component
 */
export const Default: Story = {
    render: (props) => (
        <SegmentedControl {...props}>
            <SegmentedControlItem label="7D" value="7d" />
            <SegmentedControlItem label="30D" value="30d" />
            <SegmentedControlItem label="1Y" value="1y" />
            <SegmentedControlItem label="All" value="all" />
        </SegmentedControl>
    ),
    args: {
        label: 'Chart range',
        defaultValue: '30d',
        name: 'range',
        disabled: false,
        onValueChange: undefined,
    },
};

/**
 * Usage of the `SegmentedControl` component with icon items: hover an item to see its label. Without a visible label,
 * name the segmented control with `aria-label`.
 */
export const Icons: Story = {
    render: (props) => (
        <SegmentedControl {...props}>
            <SegmentedControlItem icon={IconType.MONITOR} label="Match device" value="system" />
            <SegmentedControlItem icon={IconType.SUN} label="Light" value="light" />
            <SegmentedControlItem icon={IconType.MOON} label="Dark" value="dark" />
        </SegmentedControl>
    ),
    args: {
        'aria-label': 'Theme',
        defaultValue: 'system',
        name: 'theme',
        disabled: false,
        onValueChange: undefined,
    },
};

/**
 * Usage example of a controlled `SegmentedControl` component.
 */
export const Controlled: Story = {
    render: (props) => {
        const [value, setValue] = useState('system');

        return (
            <SegmentedControl {...props} onValueChange={setValue} value={value}>
                <SegmentedControlItem icon={IconType.MONITOR} label="Match device" value="system" />
                <SegmentedControlItem icon={IconType.SUN} label="Light" value="light" />
                <SegmentedControlItem icon={IconType.MOON} label="Dark" value="dark" />
            </SegmentedControl>
        );
    },
    args: {
        'aria-label': 'Theme',
        name: 'theme',
        disabled: false,
    },
};

export default meta;
