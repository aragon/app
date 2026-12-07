import type * as GovUiKit from '@aragon/gov-ui-kit';
import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as useConnectedUserModule from '../../../hooks/useConnectedUser';
import {
    type INavigationSidebarAccountProps,
    NavigationSidebarAccount,
} from './navigationSidebarAccount';

jest.mock('@aragon/gov-ui-kit', () => ({
    ...jest.requireActual<typeof GovUiKit>('@aragon/gov-ui-kit'),
    MemberAvatar: () => <div />,
}));

describe('<NavigationSidebarAccount /> component', () => {
    const useConnectedUserSpy = jest.spyOn(
        useConnectedUserModule,
        'useConnectedUser',
    );
    const address = '0x251D7a1B2a0Fd2E6C2b6A6dC6fBf3c1E8a2E96B8';

    beforeEach(() => {
        useConnectedUserSpy.mockReturnValue({
            address,
            ensName: undefined,
            displayName: undefined,
            avatarSrc: undefined,
            addressLink: undefined,
            profileMode: undefined,
            openProfile: jest.fn(),
            disconnect: jest.fn(),
        });
    });

    afterEach(() => {
        useConnectedUserSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<INavigationSidebarAccountProps>,
    ) => {
        const completeProps: INavigationSidebarAccountProps = {
            onConnect: jest.fn(),
            ...props,
        };

        return (
            <GukModulesProvider>
                <NavigationSidebarAccount {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('renders a connect button that opens the wallet flow while disconnected', async () => {
        const onConnect = jest.fn();
        render(createTestComponent({ onConnect }));

        await userEvent.click(
            screen.getByRole('button', {
                name: /navigationSidebarAccount.connect/,
            }),
        );
        expect(onConnect).toHaveBeenCalled();
    });

    it('shows the name with the truncated address below once connected', () => {
        render(createTestComponent({ user: { address, name: 'whomst' } }));

        expect(screen.getByText('whomst')).toBeInTheDocument();
        expect(screen.getByText('0x251D…96B8')).toBeInTheDocument();
    });

    it('falls back to the truncated address alone when the user has no name', () => {
        render(createTestComponent({ user: { address } }));

        expect(screen.getAllByText('0x251D…96B8')).toHaveLength(1);
    });

    it('opens the user menu instead of the wallet flow once connected', async () => {
        const onConnect = jest.fn();
        render(createTestComponent({ onConnect, user: { address } }));

        await userEvent.click(
            screen.getByRole('button', { name: /0x251D…96B8/ }),
        );

        expect(screen.getByRole('menu')).toBeInTheDocument();
        expect(onConnect).not.toHaveBeenCalled();
    });

    it('takes the hover and active treatment of the navigation selectors', () => {
        render(createTestComponent({ user: { address } }));

        expect(screen.getByRole('button', { name: /0x251D…96B8/ })).toHaveClass(
            'hover:bg-surface-hover',
            'hover:shadow-surface-default',
            'active:border-surface-active',
            'active:bg-surface-active',
        );
    });

    it('shows the to-dos waiting on the avatar and passes them to the menu', async () => {
        render(
            createTestComponent({
                user: { address },
                todos: { count: 4, href: '/todos', isActive: false },
            }),
        );

        expect(screen.getByText('4')).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button'));
        expect(
            screen.getByRole('menuitem', { name: /navigationUserMenu.todos/ }),
        ).toBeInTheDocument();
    });

    it('shows no count when nothing is waiting', () => {
        render(
            createTestComponent({
                user: { address },
                todos: { count: 0, href: '/todos', isActive: false },
            }),
        );

        expect(screen.queryByText('0')).not.toBeInTheDocument();
    });
});
