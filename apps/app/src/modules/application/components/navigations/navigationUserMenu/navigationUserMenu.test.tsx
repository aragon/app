import type * as GovUiKit from '@aragon/gov-ui-kit';
import { addressUtils, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as useConnectedUserModule from '../../../hooks/useConnectedUser';
import {
    type INavigationUserMenuProps,
    NavigationUserMenu,
} from './navigationUserMenu';

jest.mock('@aragon/gov-ui-kit', () => ({
    ...jest.requireActual<typeof GovUiKit>('@aragon/gov-ui-kit'),
    MemberAvatar: () => <div />,
}));

describe('<NavigationUserMenu /> component', () => {
    const useConnectedUserSpy = jest.spyOn(
        useConnectedUserModule,
        'useConnectedUser',
    );
    const address = '0x95222290DD7278Aa3Ddd389Cc1E1d165CC4BAfe5';

    const mockConnectedUser = (
        values?: Partial<
            ReturnType<typeof useConnectedUserModule.useConnectedUser>
        >,
    ) =>
        useConnectedUserSpy.mockReturnValue({
            address,
            ensName: undefined,
            displayName: undefined,
            avatarSrc: undefined,
            addressLink: 'https://etherscan.io/address/0x9522',
            profileMode: undefined,
            openProfile: jest.fn(),
            disconnect: jest.fn(),
            ...values,
        });

    beforeEach(() => {
        mockConnectedUser();
    });

    afterEach(() => {
        useConnectedUserSpy.mockReset();
    });

    const createTestComponent = (props?: Partial<INavigationUserMenuProps>) => {
        const completeProps: INavigationUserMenuProps = {
            children: <button type="button">trigger</button>,
            ...props,
        };

        return (
            <GukModulesProvider>
                <NavigationUserMenu {...completeProps} />
            </GukModulesProvider>
        );
    };

    const openMenu = () =>
        userEvent.click(screen.getByRole('button', { name: 'trigger' }));

    it('opens from its trigger', async () => {
        render(createTestComponent());
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();

        await openMenu();

        expect(screen.getByRole('menu')).toBeInTheDocument();
    });

    it('shows the name of the wallet above its address', async () => {
        mockConnectedUser({ displayName: 'vitalik.eth' });
        render(createTestComponent());
        await openMenu();

        const menu = within(screen.getByRole('menu'));
        expect(menu.getByText('vitalik.eth')).toBeInTheDocument();
        expect(
            menu.getByText(addressUtils.truncateAddress(address)),
        ).toBeInTheDocument();
        // The connected wallet opens no popover inside the menu.
        expect(
            screen.getByRole('menu').querySelector('[data-address-trigger]'),
        ).toBeNull();
    });

    it.each([
        ['with a name', 'vitalik.eth'],
        ['without a name', undefined],
    ])(
        'copies the full address of the wallet %s from the button beside it',
        async (_, displayName) => {
            const user = userEvent.setup();
            mockConnectedUser({ displayName });
            render(createTestComponent());
            await user.click(screen.getByRole('button', { name: 'trigger' }));

            await user.click(
                within(screen.getByRole('menu')).getByRole('button', {
                    name: 'Copy',
                }),
            );
            expect(await navigator.clipboard.readText()).toBe(address);
        },
    );

    it('shows the address alone for a wallet without a name', async () => {
        render(createTestComponent());
        await openMenu();

        expect(
            within(screen.getByRole('menu')).getAllByText(
                addressUtils.truncateAddress(address),
            ),
        ).toHaveLength(1);
        expect(
            screen.getByRole('menu').querySelector('[data-address-trigger]'),
        ).toBeNull();
    });

    it('links the To do item to the page of the current scope with the count waiting', async () => {
        const href = '/todos?ws=demo';
        render(
            createTestComponent({
                todos: { count: 3, href, isActive: false },
            }),
        );
        await openMenu();

        const item = screen.getByRole('menuitem', {
            name: /navigationUserMenu.todos/,
        });
        expect(item).toHaveAttribute('href', href);
        expect(item).not.toHaveAttribute('aria-current');
        expect(within(item).getByText('3')).toBeInTheDocument();
    });

    it('marks the To do item as the current page and hides a zero count', async () => {
        render(
            createTestComponent({
                todos: { count: 0, href: '/todos', isActive: true },
            }),
        );
        await openMenu();

        const item = screen.getByRole('menuitem', {
            name: /navigationUserMenu.todos/,
        });
        expect(item).toHaveAttribute('aria-current', 'page');
        expect(within(item).queryByText('0')).not.toBeInTheDocument();
    });

    it('renders no To do item without to-dos', async () => {
        render(createTestComponent());
        await openMenu();

        expect(
            screen.queryByRole('menuitem', {
                name: /navigationUserMenu.todos/,
            }),
        ).not.toBeInTheDocument();
    });

    it.each(['create', 'edit'] as const)(
        'opens the Aragon profile flow to %s the profile',
        async (profileMode) => {
            const openProfile = jest.fn();
            mockConnectedUser({ profileMode, openProfile });
            render(createTestComponent());
            await openMenu();

            await userEvent.click(
                screen.getByRole('menuitem', {
                    name: new RegExp(
                        `navigationUserMenu.profile.${profileMode}`,
                    ),
                }),
            );

            expect(openProfile).toHaveBeenCalledWith(profileMode);
        },
    );

    it('renders no profile item while Aragon profiles are off', async () => {
        render(createTestComponent());
        await openMenu();

        expect(
            screen.queryByRole('menuitem', {
                name: /navigationUserMenu.profile/,
            }),
        ).not.toBeInTheDocument();
    });

    describe('from the keyboard', () => {
        const openMenuWithKeyboard = async (
            user: ReturnType<typeof userEvent.setup>,
        ) => {
            screen.getByRole('button', { name: 'trigger' }).focus();
            await user.keyboard('{Enter}');
        };

        // The address is a link to the explorer with a copy button beside it, and no popover.
        it('moves through the explorer link and the menu items with Tab and Shift+Tab', async () => {
            const user = userEvent.setup();
            mockConnectedUser({ profileMode: 'edit' });
            render(createTestComponent());
            await openMenuWithKeyboard(user);

            const profileItem = screen.getByRole('menuitem', {
                name: /navigationUserMenu.profile.edit/,
            });
            const explorerLink = screen.getByRole('link', {
                name: addressUtils.truncateAddress(address),
            });
            const copyButton = screen.getByRole('button', { name: 'Copy' });
            expect(profileItem).toHaveFocus();

            await user.tab();
            expect(explorerLink).toHaveFocus();
            await user.tab();
            expect(copyButton).toHaveFocus();
            await user.tab();
            expect(profileItem).toHaveFocus();
            await user.tab({ shift: true });
            expect(copyButton).toHaveFocus();
        });

        it('keeps the arrow keys, Enter and Escape of the menu', async () => {
            const user = userEvent.setup();
            const disconnect = jest.fn();
            mockConnectedUser({ profileMode: 'edit', disconnect });
            render(createTestComponent());
            await openMenuWithKeyboard(user);

            await user.keyboard('{ArrowDown}');
            expect(
                screen.getByRole('menuitem', {
                    name: /navigationUserMenu.disconnect/,
                }),
            ).toHaveFocus();
            await user.keyboard('{Enter}');
            expect(disconnect).toHaveBeenCalled();

            await openMenuWithKeyboard(user);
            await user.keyboard('{Escape}');
            expect(screen.queryByRole('menu')).not.toBeInTheDocument();
        });
    });

    it('disconnects the wallet', async () => {
        const disconnect = jest.fn();
        mockConnectedUser({ disconnect });
        render(createTestComponent());
        await openMenu();

        await userEvent.click(
            screen.getByRole('menuitem', {
                name: /navigationUserMenu.disconnect/,
            }),
        );

        expect(disconnect).toHaveBeenCalled();
    });
});
