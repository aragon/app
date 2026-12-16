import { render, screen } from '@testing-library/react';
import {
    type INavigationTodoCountProps,
    NavigationTodoCount,
} from './navigationTodoCount';

describe('<NavigationTodoCount /> component', () => {
    const createTestComponent = (
        props?: Partial<INavigationTodoCountProps>,
    ) => {
        const completeProps: INavigationTodoCountProps = {
            count: 1,
            ...props,
        };

        return <NavigationTodoCount {...completeProps} />;
    };

    it('shows the number of to-dos waiting', () => {
        render(createTestComponent({ count: 12 }));
        expect(screen.getByText('12')).toBeInTheDocument();
    });

    it('renders nothing when nothing is waiting', () => {
        const { container } = render(createTestComponent({ count: 0 }));
        expect(container).toBeEmptyDOMElement();
    });
});
