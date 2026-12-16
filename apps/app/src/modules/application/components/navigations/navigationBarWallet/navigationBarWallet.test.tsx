import type * as GovUiKit from '@aragon/gov-ui-kit';
import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as useConnectedUserModule from '../../../hooks/useConnectedUser';
import {
    type INavigationBarWalletProps,
    NavigationBarWallet,
} from './navigationBarWallet';

jest.mock('@aragon/gov-ui-kit', () => ({
    ...jest.requireActual<typeof GovUiKit>('@aragon/gov-ui-kit'),
    MemberAvatar: () => <div />,
}));

describe('<NavigationBarWallet /> component', () => {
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
        props?: Partial<INavigationBarWalletProps>,
    ) => {
        const completeProps: INavigationBarWalletProps = {
            onConnect: jest.fn(),
            ...props,
        };

        return (
            <GukModulesProvider>
                <NavigationBarWallet {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('opens the wallet flow while disconnected', async () => {
        const onConnect = jest.fn();
        render(createTestComponent({ onConnect }));

        await userEvent.click(screen.getByRole('button'));

        expect(onConnect).toHaveBeenCalled();
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });

    it('opens the user menu once connected', async () => {
        const onConnect = jest.fn();
        render(
            createTestComponent({ onConnect, user: { address, name: 'me' } }),
        );

        await userEvent.click(screen.getByRole('button'));

        expect(screen.getByRole('menu')).toBeInTheDocument();
        expect(onConnect).not.toHaveBeenCalled();
    });

    it('shows the to-dos waiting on the button and in the menu', async () => {
        render(
            createTestComponent({
                user: { address, name: 'me' },
                todos: { count: 2, href: '/todos', isActive: false },
            }),
        );

        expect(screen.getByText('2')).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button'));
        expect(
            screen.getByRole('menuitem', { name: /navigationUserMenu.todos/ }),
        ).toBeInTheDocument();
    });
});
