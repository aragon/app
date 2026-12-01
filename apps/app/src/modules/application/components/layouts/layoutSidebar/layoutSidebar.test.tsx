import { render, screen } from '@testing-library/react';
import { type ILayoutSidebarProps, LayoutSidebar } from './layoutSidebar';

jest.mock('../../supportChat', () => ({
    SupportChatLauncher: () => null,
}));

describe('<LayoutSidebar /> component', () => {
    const createTestComponent = (props?: Partial<ILayoutSidebarProps>) => {
        const completeProps: ILayoutSidebarProps = {
            navigation: <nav aria-label="navigation" />,
            ...props,
        };

        return <LayoutSidebar {...completeProps} />;
    };

    it('renders the navigation, the page and the footer below the page', () => {
        render(createTestComponent({ children: 'page-content' }));

        expect(
            screen.getByRole('navigation', { name: 'navigation' }),
        ).toBeInTheDocument();
        expect(screen.getByText('page-content')).toBeInTheDocument();
        expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    });

    it('renders no footer without a navigation, leaving it to the root layout', () => {
        render(createTestComponent({ navigation: null, children: 'page' }));

        expect(screen.getByText('page')).toBeInTheDocument();
        expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
    });
});
