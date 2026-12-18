import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { IconType } from '../../icon';
import { SegmentedControl } from '..';

// Adds a "placeholder" item, as a segmented control needs at least two items, of the same kind as the story's item
const ComponentWrapper: Decorator = (Story, { args }) => (
    <SegmentedControl.Root aria-label="Example" defaultValue="placeholder">
        <Story />
        <SegmentedControl.Item
            icon={IconType.MOON}
            iconOnly={args.iconOnly === true}
            label="Placeholder"
            value="placeholder"
        />
    </SegmentedControl.Root>
);

/**
 * One option of a `SegmentedControl.Root`, as a direct child of it. The label is visible text, or the tooltip and
 * accessible name of an icon-only item.
 */
const meta: Meta<typeof SegmentedControl.Item> = {
    title: 'Core/SegmentedControl/SegmentedControl.Item',
    component: SegmentedControl.Item,
    decorators: ComponentWrapper,
};

type Story = StoryObj<typeof SegmentedControl.Item>;

/**
 * Default usage of the `SegmentedControl.Item` component: a text label.
 */
export const Default: Story = {
    args: {
        label: 'Light',
        value: 'light',
    },
};

/**
 * An icon before the label.
 */
export const WithIcon: Story = {
    args: {
        label: 'Light',
        value: 'light',
        icon: IconType.SUN,
    },
};

/**
 * The icon alone; hover it to see the label in a tooltip.
 */
export const IconOnly: Story = {
    args: {
        label: 'Light',
        value: 'light',
        icon: IconType.SUN,
        iconOnly: true,
    },
};

/**
 * A single disabled item.
 */
export const Disabled: Story = {
    args: {
        label: 'Light',
        value: 'light',
        icon: IconType.SUN,
        disabled: true,
    },
};

export default meta;
