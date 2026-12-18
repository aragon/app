import type { Meta, StoryObj } from '@storybook/react-vite';
import { IconType } from '../../../icon';
import { SegmentedControl } from '..';

const meta: Meta<typeof SegmentedControl.Item> = {
    title: 'Core/Forms/SegmentedControl/SegmentedControl.Item',
    component: SegmentedControl.Item,
};

type Story = StoryObj<typeof SegmentedControl.Item>;

/**
 * Default usage of the `SegmentedControl.Item` component, next to a second text item to show the unselected state.
 */
export const Default: Story = {
    render: (props) => (
        <SegmentedControl.Root aria-label="Chart range" key={props.value}>
            <SegmentedControl.Item {...props} />
            <SegmentedControl.Item label="1Y" value="1y" />
        </SegmentedControl.Root>
    ),
    args: {
        value: '30d',
        label: '30D',
        disabled: false,
    },
    argTypes: {
        icon: { control: false },
    },
};

/**
 * Usage of the `SegmentedControl.Item` component with an icon, next to a second icon item: the icon replaces the label
 * text, and the label shows in a tooltip on hover.
 */
export const WithIcon: Story = {
    render: (props) => (
        <SegmentedControl.Root aria-label="Theme" key={props.value}>
            <SegmentedControl.Item {...props} />
            <SegmentedControl.Item icon={IconType.MOON} label="Dark" value="dark" />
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
