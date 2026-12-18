import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IconType } from '../../../icon';
import { SegmentedControl } from '..';
import type { ISegmentedControlRootProps } from './segmentedControlRoot';

describe('<SegmentedControl.Root /> component', () => {
    const createTestComponent = (props: Partial<ISegmentedControlRootProps> = {}) => {
        const completeProps = { 'aria-label': 'Theme', ...props } as ISegmentedControlRootProps;

        return (
            <SegmentedControl.Root {...completeProps}>
                <SegmentedControl.Item icon={IconType.MONITOR} label="Match device" value="system" />
                <SegmentedControl.Item icon={IconType.SUN} label="Light" value="light" />
                <SegmentedControl.Item icon={IconType.MOON} label="Dark" value="dark" />
            </SegmentedControl.Root>
        );
    };

    it('renders a named radio group with one radio per item', () => {
        render(createTestComponent());
        expect(screen.getByRole('radiogroup', { name: 'Theme' })).toBeInTheDocument();
        expect(screen.getAllByRole('radio')).toHaveLength(3);
    });

    it('selects the first item when no value or default value is given', () => {
        render(createTestComponent());
        expect(screen.getByRole('radio', { name: 'Match device' })).toBeChecked();
    });

    it('selects the item of the default value', () => {
        render(createTestComponent({ defaultValue: 'dark' }));
        expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    });

    it('selects another item on click and calls onChange with its value', async () => {
        const user = userEvent.setup();
        const onChange = jest.fn();
        render(createTestComponent({ onChange }));
        await user.click(screen.getByRole('radio', { name: 'Light' }));
        expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
        expect(onChange).toHaveBeenCalledWith('light');
    });

    it('keeps the selected item selected when it is clicked again', async () => {
        const user = userEvent.setup();
        const onChange = jest.fn();
        render(createTestComponent({ defaultValue: 'light', onChange }));
        await user.click(screen.getByRole('radio', { name: 'Light' }));
        expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
        expect(onChange).not.toHaveBeenCalled();
    });

    it('follows the value prop when controlled', () => {
        const { rerender } = render(createTestComponent({ value: 'light' }));
        expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
        rerender(createTestComponent({ value: 'dark' }));
        expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    });

    it('moves the selection with the arrow keys', async () => {
        const user = userEvent.setup();
        const onChange = jest.fn();
        render(createTestComponent({ onChange }));
        await user.tab();
        expect(screen.getByRole('radio', { name: 'Match device' })).toHaveFocus();
        // Radix moves the focus on the next tick and selects the item it lands on while the arrow key is held.
        await user.keyboard('{ArrowRight>}');
        await waitFor(() => expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked());
        await user.keyboard('{/ArrowRight}');
        expect(onChange).toHaveBeenCalledWith('light');
    });

    it('disables every item when disabled', async () => {
        const user = userEvent.setup();
        const onChange = jest.fn();
        render(createTestComponent({ disabled: true, onChange }));
        for (const radio of screen.getAllByRole('radio')) {
            expect(radio).toBeDisabled();
        }
        await user.click(screen.getByRole('radio', { name: 'Dark' }));
        expect(onChange).not.toHaveBeenCalled();
    });

    it('works with items wrapped in other components', async () => {
        const user = userEvent.setup();
        const onChange = jest.fn();
        const WrappedItem = (props: { label: string; value: string }) => <SegmentedControl.Item {...props} />;
        render(
            <SegmentedControl.Root aria-label="Range" onChange={onChange}>
                <WrappedItem label="7D" value="7d" />
                <WrappedItem label="30D" value="30d" />
            </SegmentedControl.Root>,
        );
        expect(screen.getByRole('radio', { name: '7D' })).toBeChecked();
        await user.click(screen.getByRole('radio', { name: '30D' }));
        expect(onChange).toHaveBeenCalledWith('30d');
    });

    it('names the group with its label and shows the help text', () => {
        render(
            <SegmentedControl.Root helpText="How vote totals show" label="Voting display">
                <SegmentedControl.Item label="Percent" value="percent" />
                <SegmentedControl.Item label="Tokens" value="tokens" />
            </SegmentedControl.Root>,
        );
        expect(screen.getByRole('radiogroup', { name: 'Voting display' })).toBeInTheDocument();
        expect(screen.getByText('How vote totals show')).toBeInTheDocument();
    });

    it('submits the selected value with its name', () => {
        render(
            <form aria-label="Settings">
                <SegmentedControl.Root aria-label="Range" defaultValue="30d" name="range">
                    <SegmentedControl.Item label="7D" value="7d" />
                    <SegmentedControl.Item label="30D" value="30d" />
                </SegmentedControl.Root>
            </form>,
        );
        const form = screen.getByRole('form', { name: 'Settings' }) as HTMLFormElement;
        expect(new FormData(form).get('range')).toBe('30d');
    });

    it('warns the developer when it has fewer than 2 items', () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        render(
            <SegmentedControl.Root aria-label="Single">
                <SegmentedControl.Item label="Only" value="only" />
            </SegmentedControl.Root>,
        );
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('has 1 items'));
        warn.mockRestore();
    });

    it('warns the developer when icon and text items are mixed', () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        render(
            <SegmentedControl.Root aria-label="Mixed">
                <SegmentedControl.Item icon={IconType.SUN} label="Light" value="light" />
                <SegmentedControl.Item label="Dark" value="dark" />
            </SegmentedControl.Root>,
        );
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('mixes icon items'));
        warn.mockRestore();
    });
});
