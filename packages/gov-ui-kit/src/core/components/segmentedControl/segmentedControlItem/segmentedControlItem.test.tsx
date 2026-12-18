import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IconType } from '../../icon';
import { SegmentedControl } from '..';
import type { ISegmentedControlItemProps } from './segmentedControlItem';

describe('<SegmentedControl.Item /> component', () => {
    const createTestComponent = (props: Partial<ISegmentedControlItemProps> = {}) => {
        const completeProps: ISegmentedControlItemProps = { label: 'Light', value: 'light', ...props };

        return (
            <SegmentedControl.Root aria-label="Theme" defaultValue="dark">
                <SegmentedControl.Item {...completeProps} />
                <SegmentedControl.Item label="Dark" value="dark" />
            </SegmentedControl.Root>
        );
    };

    it('renders a radio with the label as visible text', () => {
        render(createTestComponent());
        expect(screen.getByRole('radio', { name: 'Light' })).toBeInTheDocument();
        expect(screen.getByText('Light')).toBeInTheDocument();
    });

    it('renders the icon before the label', () => {
        render(createTestComponent({ icon: IconType.SUN }));
        expect(screen.getByTestId(IconType.SUN)).toBeInTheDocument();
        expect(screen.getByText('Light')).toBeInTheDocument();
    });

    it('hides the label text and names the radio with it when icon-only', () => {
        render(createTestComponent({ icon: IconType.SUN, iconOnly: true }));
        expect(screen.queryByText('Light')).not.toBeInTheDocument();
        expect(screen.getByRole('radio', { name: 'Light' })).toBeInTheDocument();
    });

    it('shows the label in a tooltip on hover when icon-only', async () => {
        const user = userEvent.setup();
        render(createTestComponent({ icon: IconType.SUN, iconOnly: true }));
        await user.hover(screen.getByRole('radio', { name: 'Light' }));
        expect(await screen.findByRole('tooltip')).toHaveTextContent('Light');
    });

    it('ignores iconOnly without an icon and keeps the label visible', () => {
        render(createTestComponent({ iconOnly: true }));
        expect(screen.getByText('Light')).toBeInTheDocument();
    });

    it('can be disabled on its own', async () => {
        const user = userEvent.setup();
        render(createTestComponent({ disabled: true }));
        expect(screen.getByRole('radio', { name: 'Light' })).toBeDisabled();
        expect(screen.getByRole('radio', { name: 'Dark' })).toBeEnabled();
        await user.click(screen.getByRole('radio', { name: 'Light' }));
        expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    });

    it('passes other button attributes to the radio', () => {
        render(createTestComponent({ id: 'light-item' }));
        expect(screen.getByRole('radio', { name: 'Light' })).toHaveAttribute('id', 'light-item');
    });
});
