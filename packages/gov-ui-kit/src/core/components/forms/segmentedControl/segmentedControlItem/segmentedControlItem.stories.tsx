import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { IconType } from '../../../icon';
import { SegmentedControl } from '..';

// The story's item sits between real siblings of its kind: a chart range for a text item, the theme for an icon item.
const ComponentWrapper: Decorator = (Story, { args }) =>
    args.icon == null ? (
        <SegmentedControl.Root aria-label="Chart range" defaultValue="7d">
            <SegmentedControl.Item label="7D" value="7d" />
            <Story />
            <SegmentedControl.Item label="1Y" value="1y" />
        </SegmentedControl.Root>
    ) : (
        <SegmentedControl.Root aria-label="Theme" defaultValue="system">
            <SegmentedControl.Item icon={IconType.MONITOR} label="Match device" value="system" />
            <Story />
            <SegmentedControl.Item icon={IconType.MOON} label="Dark" value="dark" />
        </SegmentedControl.Root>
    );

/**
 * One option of a `SegmentedControl.Root`: a text, or an icon whose label becomes its tooltip and accessible name.
 */
const meta: Meta<typeof SegmentedControl.Item> = {
    title: 'Core/Forms/SegmentedControl/SegmentedControl.Item',
    component: SegmentedControl.Item,
    decorators: ComponentWrapper,
};

type Story = StoryObj<typeof SegmentedControl.Item>;

/**
 * A text item: the label is the visible text.
 */
export const Text: Story = {
    args: {
        label: '30D',
        value: '30d',
    },
};

/**
 * An icon item: the icon shows, and the label appears in a tooltip on hover.
 */
export const Icon: Story = {
    args: {
        label: 'Light',
        value: 'light',
        icon: IconType.SUN,
    },
};

/**
 * A single disabled item, here a range with no data yet.
 */
export const Disabled: Story = {
    args: {
        label: '30D',
        value: '30d',
        disabled: true,
    },
};

export default meta;
