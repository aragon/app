import { render, screen } from '@testing-library/react';
import { DaoAvatar, type IDaoAvatarProps } from './daoAvatar';

describe('<DaoAvatar/> component', () => {
    const createTestComponent = (props?: Partial<IDaoAvatarProps>) => {
        const completeProps: IDaoAvatarProps = { ...props };

        return <DaoAvatar {...completeProps} />;
    };

    it('renders the daoName (in uppercase) as fallback if it is two characters or less', () => {
        let name = 'a';
        const { rerender } = render(createTestComponent({ name }));
        expect(screen.getByText(name.toUpperCase())).toBeInTheDocument();

        name = 'ab';
        rerender(createTestComponent({ name }));
        expect(screen.getByText(name.toUpperCase())).toBeInTheDocument();
    });

    it.each([
        ['xs', 'text-[8px]'],
        ['sm', 'text-xs'],
    ] as const)('sizes the initials of a %s avatar as the avatar does, so two letters fit', (size, textClass) => {
        render(createTestComponent({ name: 'My workspace', size }));

        const initials = screen.getByText('MW');
        expect(initials.parentElement?.parentElement).toHaveClass(textClass);
        expect(initials.className).not.toMatch(/(^|\s)text-(xs|sm|base|lg|xl|2xl|md|\[)/);
    });

    it('renders the first letter of the first and second words of the daoName when it contains multiple words separated by a space', () => {
        const name = 'patito dao';
        const expected = 'PD';

        render(createTestComponent({ name }));
        expect(screen.getByText(expected)).toBeInTheDocument();
    });

    it('renders the badge next to the initials fallback', () => {
        render(createTestComponent({ name: 'Aragon DAO', badge: <span data-testid="badge" /> }));
        expect(screen.getByTestId('badge')).toBeInTheDocument();
        expect(screen.getByText('AD')).toBeInTheDocument();
    });
});
