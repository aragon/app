import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { IconType } from '../../../icon';
import { SegmentedControl } from '..';

const meta: Meta<typeof SegmentedControl.Root> = {
    title: 'Core/Forms/SegmentedControl/SegmentedControl.Root',
    component: SegmentedControl.Root,
};

type Story = StoryObj<typeof SegmentedControl.Root>;

/**
 * Default usage of the `SegmentedControl.Root` component
 */
export const Default: Story = {
    render: (props) => (
        <SegmentedControl.Root {...props}>
            <SegmentedControl.Item label="7D" value="7d" />
            <SegmentedControl.Item label="30D" value="30d" />
            <SegmentedControl.Item label="1Y" value="1y" />
            <SegmentedControl.Item label="All" value="all" />
        </SegmentedControl.Root>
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
 * Usage of the `SegmentedControl.Root` component with icon items: hover an item to see its label. Without a visible label,
 * name the segmented control with `aria-label`.
 */
export const Icons: Story = {
    render: (props) => (
        <SegmentedControl.Root {...props}>
            <SegmentedControl.Item icon={IconType.MONITOR} label="Match device" value="system" />
            <SegmentedControl.Item icon={IconType.SUN} label="Light" value="light" />
            <SegmentedControl.Item icon={IconType.MOON} label="Dark" value="dark" />
        </SegmentedControl.Root>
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
 * Usage example of a controlled `SegmentedControl.Root` component.
 */
export const Controlled: Story = {
    render: (props) => {
        const [value, setValue] = useState('system');

        return (
            <SegmentedControl.Root {...props} onValueChange={setValue} value={value}>
                <SegmentedControl.Item icon={IconType.MONITOR} label="Match device" value="system" />
                <SegmentedControl.Item icon={IconType.SUN} label="Light" value="light" />
                <SegmentedControl.Item icon={IconType.MOON} label="Dark" value="dark" />
            </SegmentedControl.Root>
        );
    },
    args: {
        'aria-label': 'Theme',
        name: 'theme',
        disabled: false,
    },
};

export default meta;
