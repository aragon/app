import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { IconType } from '../icon';
import { SegmentedControl } from './index';
import { type ISegmentedControlRootProps, SegmentedControlRoot } from './segmentedControlRoot';

/**
 * `SegmentedControl` picks one value out of 2 to 5 short options, and the choice applies at once. It shares the
 * Switch's look: the same track, height and solid knob, which slides to the selected item.
 *
 * - Exactly one item is always selected. Clicking the selected item keeps it, and `onChange` is never called without
 *   a value.
 * - Keyboard: `Tab` moves focus to the selected item, the arrow keys move and select.
 * - Items are equal width. Use either icon-only items, whose label becomes a tooltip and accessible name, or text
 *   items, not both.
 * - Give the control a name with `aria-label`, or `aria-labelledby` pointing at a visible label.
 *
 * When to use something else: a `RadioGroup` for a choice inside a form, `Tabs` to switch between views, a `Switch`
 * for an on/off setting and a `Dropdown` for more than 5 options.
 */
const meta: Meta<typeof SegmentedControlRoot> = {
    title: 'Core/Components/SegmentedControl',
    component: SegmentedControlRoot,
    subcomponents: { 'SegmentedControl.Item': SegmentedControl.Item },
};

type Story = StoryObj<typeof SegmentedControlRoot>;

/**
 * Icon-only items for the colour theme: follow the device, always light or always dark. Hover an item to see its
 * label.
 */
export const Theme: Story = {
    args: {
        'aria-label': 'Theme',
        defaultValue: 'system',
    },
    render: (props) => (
        <SegmentedControl.Root {...props}>
            <SegmentedControl.Item icon={IconType.MONITOR} iconOnly={true} label="Match device" value="system" />
            <SegmentedControl.Item icon={IconType.SUN} iconOnly={true} label="Light" value="light" />
            <SegmentedControl.Item icon={IconType.MOON} iconOnly={true} label="Dark" value="dark" />
        </SegmentedControl.Root>
    ),
};

/**
 * Text items, for options a short word names better than an icon.
 */
export const Text: Story = {
    args: {
        'aria-label': 'Chart range',
        defaultValue: '30d',
    },
    render: (props) => (
        <SegmentedControl.Root {...props}>
            <SegmentedControl.Item label="7D" value="7d" />
            <SegmentedControl.Item label="30D" value="30d" />
            <SegmentedControl.Item label="1Y" value="1y" />
            <SegmentedControl.Item label="All" value="all" />
        </SegmentedControl.Root>
    ),
};

/**
 * Text items with an icon before the label.
 */
export const TextWithIcon: Story = {
    args: {
        'aria-label': 'Theme',
        defaultValue: 'light',
    },
    render: (props) => (
        <SegmentedControl.Root {...props}>
            <SegmentedControl.Item icon={IconType.SUN} label="Light" value="light" />
            <SegmentedControl.Item icon={IconType.MOON} label="Dark" value="dark" />
        </SegmentedControl.Root>
    ),
};

/**
 * Controlled usage: the parent owns the value and updates it from `onChange`.
 */
export const Controlled: Story = {
    args: {
        'aria-label': 'Theme',
    },
    render: ({ value: _value, onChange: _onChange, ...props }: ISegmentedControlRootProps) => {
        const [value, setValue] = useState('system');

        return (
            <div className="flex items-center gap-related">
                <SegmentedControl.Root {...props} onChange={setValue} value={value}>
                    <SegmentedControl.Item
                        icon={IconType.MONITOR}
                        iconOnly={true}
                        label="Match device"
                        value="system"
                    />
                    <SegmentedControl.Item icon={IconType.SUN} iconOnly={true} label="Light" value="light" />
                    <SegmentedControl.Item icon={IconType.MOON} iconOnly={true} label="Dark" value="dark" />
                </SegmentedControl.Root>
                <p className="type-supporting text-surface-secondary">Selected: {value}</p>
            </div>
        );
    },
};

/**
 * A visible label named through `aria-labelledby`, as in a menu row.
 */
export const WithVisibleLabel: Story = {
    args: {
        'aria-labelledby': 'segmented-control-theme-label',
        defaultValue: 'system',
    },
    render: (props) => (
        <div className="flex w-64 items-center justify-between gap-related">
            <span className="type-label text-surface-primary" id="segmented-control-theme-label">
                Theme
            </span>
            <SegmentedControl.Root {...props}>
                <SegmentedControl.Item icon={IconType.MONITOR} iconOnly={true} label="Match device" value="system" />
                <SegmentedControl.Item icon={IconType.SUN} iconOnly={true} label="Light" value="light" />
                <SegmentedControl.Item icon={IconType.MOON} iconOnly={true} label="Dark" value="dark" />
            </SegmentedControl.Root>
        </div>
    ),
};

/**
 * Disabled: no item can be selected, and the selected one stays visible.
 */
export const Disabled: Story = {
    args: {
        'aria-label': 'Theme',
        defaultValue: 'light',
        disabled: true,
    },
    render: (props) => (
        <SegmentedControl.Root {...props}>
            <SegmentedControl.Item icon={IconType.MONITOR} iconOnly={true} label="Match device" value="system" />
            <SegmentedControl.Item icon={IconType.SUN} iconOnly={true} label="Light" value="light" />
            <SegmentedControl.Item icon={IconType.MOON} iconOnly={true} label="Dark" value="dark" />
        </SegmentedControl.Root>
    ),
};

export default meta;
