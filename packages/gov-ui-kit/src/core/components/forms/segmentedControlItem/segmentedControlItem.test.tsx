import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IconType } from '../../icon';
import { SegmentedControl } from '../segmentedControl';
import { type ISegmentedControlItemProps, SegmentedControlItem } from './segmentedControlItem';

describe('<SegmentedControlItem /> component', () => {
    const createTestComponent = (props?: Partial<ISegmentedControlItemProps>) => {
        const completeProps = { label: '30D', value: '30d', ...props };

        return (
            <SegmentedControl aria-label="Chart range" defaultValue="7d">
                <SegmentedControlItem label="7D" value="7d" />
                <SegmentedControlItem {...completeProps} />
            </SegmentedControl>
        );
    };

    it('renders a radio with the label as text', () => {
        render(createTestComponent({ label: '30D' }));

        expect(screen.getByRole('radio', { name: '30D' })).not.toBeChecked();
        expect(screen.getByText('30D')).toBeInTheDocument();
    });

    it('renders the icon in place of the label and names the radio with the label', () => {
        render(createTestComponent({ icon: IconType.SUN, label: 'Light', value: 'light' }));

        expect(screen.getByTestId(IconType.SUN)).toBeInTheDocument();
        expect(screen.queryByText('Light')).not.toBeInTheDocument();
        expect(screen.getByRole('radio', { name: 'Light' })).toBeInTheDocument();
    });

    it('shows the label in a tooltip on hover when it has an icon', async () => {
        const user = userEvent.setup();

        render(createTestComponent({ icon: IconType.SUN, label: 'Light', value: 'light' }));
        await user.hover(screen.getByRole('radio', { name: 'Light' }));

        expect(await screen.findByRole('tooltip')).toHaveTextContent('Light');
    });

    it('disables the item when disabled prop is true', async () => {
        const user = userEvent.setup();

        render(createTestComponent({ disabled: true }));
        await user.click(screen.getByRole('radio', { name: '30D' }));

        expect(screen.getByRole('radio', { name: '30D' })).toBeDisabled();
        expect(screen.getByRole('radio', { name: '7D' })).toBeChecked();
    });
});
