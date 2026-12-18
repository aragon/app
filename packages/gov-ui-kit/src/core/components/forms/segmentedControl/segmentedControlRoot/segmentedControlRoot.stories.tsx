import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { IconType } from '../../../icon';
import { SegmentedControl } from '..';
import { type ISegmentedControlRootProps, SegmentedControlRoot } from './segmentedControlRoot';

/**
 * `SegmentedControl` picks one value out of 2 to 5 short options, and the choice applies at once. It shares the
 * Switch's look and size: the same track and padding, and a solid knob that slides to the selected item.
 *
 * - Exactly one item is always selected. Clicking the selected item keeps it, and `onChange` is never called without
 *   a value.
 * - Keyboard: `Tab` moves focus to the selected item, the arrow keys move and select.
 * - Items are equal width, and every item is either an icon or a text, never both: an icon item shows its label as a
 *   tooltip and accessible name.
 * - Give the control a name: a `label` shown above it, `aria-labelledby` pointing at a visible label elsewhere, or an
 *   `aria-label`.
 *
 * When to use something else: a `RadioGroup` for options that need a description, `Tabs` to switch between views, a
 * `Switch` for an on/off setting and a `Dropdown` for more than 5 options.
 */
const meta: Meta<typeof SegmentedControlRoot> = {
    title: 'Core/Forms/SegmentedControl/SegmentedControl.Root',
    component: SegmentedControlRoot,
};

type Story = StoryObj<typeof SegmentedControlRoot>;

/**
 * Icon items for the colour theme: follow the device, always light or always dark. Hover an item to see its label.
 */
export const Icons: Story = {
    args: {
        'aria-label': 'Theme',
        defaultValue: 'system',
    },
    render: (props) => (
        <SegmentedControl.Root {...props}>
            <SegmentedControl.Item icon={IconType.MONITOR} label="Match device" value="system" />
            <SegmentedControl.Item icon={IconType.SUN} label="Light" value="light" />
            <SegmentedControl.Item icon={IconType.MOON} label="Dark" value="dark" />
        </SegmentedControl.Root>
    ),
};

/**
 * Text items, for options a short word names better than an icon, such as the range of a chart.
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
 * Inside a form, with a label and help text above it, like the other form inputs.
 */
export const WithLabel: Story = {
    args: {
        label: 'Voting display',
        helpText: 'How vote totals show on proposal pages',
        defaultValue: 'percent',
        name: 'votingDisplay',
    },
    render: (props) => (
        <SegmentedControl.Root {...props}>
            <SegmentedControl.Item label="Percent" value="percent" />
            <SegmentedControl.Item label="Tokens" value="tokens" />
        </SegmentedControl.Root>
    ),
};

/**
 * Beside a visible label it points to with `aria-labelledby`, as in the theme row of the user menu.
 */
export const InlineLabel: Story = {
    args: {
        'aria-labelledby': 'segmented-control-theme-label',
        defaultValue: 'system',
    },
    render: (props) => (
        <div className="flex items-center gap-related">
            <span className="type-label-option text-surface-primary" id="segmented-control-theme-label">
                Theme
            </span>
            <SegmentedControl.Root {...props}>
                <SegmentedControl.Item icon={IconType.MONITOR} label="Match device" value="system" />
                <SegmentedControl.Item icon={IconType.SUN} label="Light" value="light" />
                <SegmentedControl.Item icon={IconType.MOON} label="Dark" value="dark" />
            </SegmentedControl.Root>
        </div>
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
                    <SegmentedControl.Item icon={IconType.MONITOR} label="Match device" value="system" />
                    <SegmentedControl.Item icon={IconType.SUN} label="Light" value="light" />
                    <SegmentedControl.Item icon={IconType.MOON} label="Dark" value="dark" />
                </SegmentedControl.Root>
                <p className="type-supporting text-surface-secondary">Theme: {value}</p>
            </div>
        );
    },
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
            <SegmentedControl.Item icon={IconType.MONITOR} label="Match device" value="system" />
            <SegmentedControl.Item icon={IconType.SUN} label="Light" value="light" />
            <SegmentedControl.Item icon={IconType.MOON} label="Dark" value="dark" />
        </SegmentedControl.Root>
    ),
};

export default meta;
