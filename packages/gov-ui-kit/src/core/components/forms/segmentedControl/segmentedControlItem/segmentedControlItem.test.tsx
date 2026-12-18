import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IconType } from '../../../icon';
import { SegmentedControl } from '..';
import type { ISegmentedControlItemProps } from './segmentedControlItem';

describe('<SegmentedControl.Item /> component', () => {
    const createTestComponent = (props: Partial<ISegmentedControlItemProps> = {}) => {
        const completeProps: ISegmentedControlItemProps = { label: '30D', value: '30d', ...props };

        return (
            <SegmentedControl.Root aria-label="Chart range" defaultValue="7d">
                <SegmentedControl.Item label="7D" value="7d" />
                <SegmentedControl.Item {...completeProps} />
            </SegmentedControl.Root>
        );
    };

    it('renders a radio with the label as visible text', () => {
        render(createTestComponent());
        expect(screen.getByRole('radio', { name: '30D' })).toBeInTheDocument();
        expect(screen.getByText('30D')).toBeInTheDocument();
    });

    it('renders the icon alone and names the radio with the label when it has an icon', () => {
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

    it('can be disabled on its own', async () => {
        const user = userEvent.setup();
        render(createTestComponent({ disabled: true }));
        expect(screen.getByRole('radio', { name: '30D' })).toBeDisabled();
        expect(screen.getByRole('radio', { name: '7D' })).toBeEnabled();
        await user.click(screen.getByRole('radio', { name: '30D' }));
        expect(screen.getByRole('radio', { name: '7D' })).toBeChecked();
    });

    it('passes other button attributes to the radio', () => {
        render(createTestComponent({ id: 'range-30d' }));
        expect(screen.getByRole('radio', { name: '30D' })).toHaveAttribute('id', 'range-30d');
    });
});
