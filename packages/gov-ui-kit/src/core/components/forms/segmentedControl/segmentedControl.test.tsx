import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { SegmentedControlItem } from '../segmentedControlItem';
import { type ISegmentedControlProps, SegmentedControl } from './segmentedControl';

describe('<SegmentedControl /> component', () => {
    const defaultChildren = [
        <SegmentedControlItem key="7d" label="7D" value="7d" />,
        <SegmentedControlItem key="30d" label="30D" value="30d" />,
        <SegmentedControlItem key="1y" label="1Y" value="1y" />,
    ];

    const createTestComponent = (props?: Partial<ISegmentedControlProps>) => (
        <SegmentedControl aria-label="Chart range" {...props}>
            {props?.children ?? defaultChildren}
        </SegmentedControl>
    );

    it('renders the segmented control correctly', () => {
        render(createTestComponent());

        expect(screen.getByRole('radiogroup', { name: 'Chart range' })).toBeInTheDocument();
        expect(screen.getAllByRole('radio')).toHaveLength(defaultChildren.length);
    });

    it('renders the label and help text and names the segmented control with the label', () => {
        render(createTestComponent({ 'aria-label': undefined, label: 'Range', helpText: 'Period of the chart' }));

        expect(screen.getByRole('radiogroup', { name: 'Range' })).toBeInTheDocument();
        expect(screen.getByText('Period of the chart')).toBeInTheDocument();
    });

    it('selects the first item when no value or default value is set', () => {
        render(createTestComponent());

        expect(screen.getByRole('radio', { checked: true })).toHaveValue('7d');
    });

    it('sets the segmented control value correctly', () => {
        render(createTestComponent({ value: '1y' }));

        expect(screen.getByRole('radio', { checked: true })).toHaveValue('1y');
    });

    it('selects the item of the default value', () => {
        render(createTestComponent({ defaultValue: '30d' }));

        expect(screen.getByRole('radio', { checked: true })).toHaveValue('30d');
    });

    it('calls `onValueChange` when an item is clicked', async () => {
        const user = userEvent.setup();
        const handleValueChange = jest.fn();

        render(createTestComponent({ onValueChange: handleValueChange }));
        await user.click(screen.getByRole('radio', { name: '30D' }));

        expect(handleValueChange).toHaveBeenCalledWith('30d');
        expect(screen.getByRole('radio', { name: '30D' })).toBeChecked();
    });

    it('keeps the selected item when it is clicked again', async () => {
        const user = userEvent.setup();
        const handleValueChange = jest.fn();

        render(createTestComponent({ defaultValue: '30d', onValueChange: handleValueChange }));
        await user.click(screen.getByRole('radio', { name: '30D' }));

        expect(handleValueChange).not.toHaveBeenCalled();
        expect(screen.getByRole('radio', { name: '30D' })).toBeChecked();
    });

    it('selects items with the arrow keys', async () => {
        const user = userEvent.setup();
        const handleValueChange = jest.fn();

        render(createTestComponent({ onValueChange: handleValueChange }));
        await user.tab();
        expect(screen.getByRole('radio', { name: '7D' })).toHaveFocus();

        // Radix moves the focus on the next tick and selects the item it lands on while the arrow key is held.
        await user.keyboard('{ArrowRight>}');
        await waitFor(() => expect(screen.getByRole('radio', { name: '30D' })).toBeChecked());
        await user.keyboard('{/ArrowRight}');
        expect(handleValueChange).toHaveBeenCalledWith('30d');
    });

    it('disables all items when disabled prop is true', () => {
        render(createTestComponent({ disabled: true }));

        for (const radio of screen.getAllByRole('radio')) {
            expect(radio).toBeDisabled();
        }
    });

    it('submits the selected value with the form', () => {
        render(<form aria-label="Settings">{createTestComponent({ name: 'range', defaultValue: '30d' })}</form>);
        const form = screen.getByRole<HTMLFormElement>('form', { name: 'Settings' });

        expect(new FormData(form).get('range')).toBe('30d');
    });

    it('works with items wrapped in other components', async () => {
        const user = userEvent.setup();
        const WrappedItem = (props: { label: string; value: string }) => <SegmentedControlItem {...props} />;

        render(
            createTestComponent({
                children: [
                    <WrappedItem key="7d" label="7D" value="7d" />,
                    <WrappedItem key="30d" label="30D" value="30d" />,
                ],
            }),
        );
        await user.click(screen.getByRole('radio', { name: '30D' }));

        expect(screen.getByRole('radio', { name: '30D' })).toBeChecked();
    });
});
