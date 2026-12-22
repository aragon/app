import { render, screen } from '@testing-library/react';
import { AlertCard, type IAlertCardProps } from './alertCard';

describe('<AlertCard /> component', () => {
    const createTestComponent = (props?: Partial<IAlertCardProps>) => {
        const completeProps: IAlertCardProps = {
            message: 'Message',
            ...props,
        };

        return <AlertCard {...completeProps} />;
    };

    it('renders an alert', () => {
        render(createTestComponent());
        expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    it('marks its variant, so an error message can be told from a note', () => {
        render(createTestComponent({ variant: 'critical' }));
        expect(screen.getByRole('alert')).toHaveAttribute('data-variant', 'critical');
    });

    it('renders the alert message and children', () => {
        const children = 'Alert Description';
        const message = 'Alert Message';
        render(createTestComponent({ children, message }));
        expect(screen.getByText(children)).toBeVisible();
        expect(screen.getByText(message)).toBeVisible();
    });
});
