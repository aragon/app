import {
    AddressResolutionProvider,
    addressEntryKey,
    addressUtils,
    GukModulesProvider,
    type ICompositeAddress,
} from '@aragon/gov-ui-kit';
import type * as GovUiKit from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as NextNavigation from 'next/navigation';
import * as wagmi from 'wagmi';
import * as UseConnectWallet from '@/modules/application/hooks/useConnectWallet';
import * as UseWalletConnected from '@/modules/application/hooks/useWalletConnected';
import { PluginInterfaceType } from '@/shared/api/daoService';
import * as useDialogContext from '@/shared/components/dialogProvider';
import type * as Navigation from '@/shared/components/navigation';
import {
    generateDao,
    generateDaoPlugin,
    generateDialogContext,
} from '@/shared/testUtils';
import { daoUtils } from '@/shared/utils/daoUtils';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { ApplicationDialogId } from '../../../constants/applicationDialogId';
import * as useConnectedUserModule from '../../../hooks/useConnectedUser';
import { type INavigationDaoProps, NavigationDao } from './navigationDao';

jest.mock('@aragon/gov-ui-kit', () => ({
    ...jest.requireActual<typeof GovUiKit>('@aragon/gov-ui-kit'),
    DaoAvatar: (props: { src: string }) => (
        <div data-src={props.src} data-testid="dao-avatar-mock" />
    ),
    Wallet: (props: { user?: ICompositeAddress; onClick: () => void }) => (
        <button onClick={props.onClick} type="button">
            {props.user ? props.user.address : 'connect-mock'}
        </button>
    ),
    Icon: (props: { icon: string }) => (
        <span data-testid={`icon-${props.icon}`} />
    ),
}));

jest.mock('../../supportChat', () => ({
    SupportChatTrigger: () => <div data-testid="support-chat-trigger-mock" />,
}));

jest.mock('@/shared/components/navigation', () => ({
    Navigation: {
        ...jest.requireActual<typeof Navigation>(
            '@/shared/components/navigation',
        ).Navigation,
        Trigger: (props: { onClick: () => void; className: string }) => (
            <button
                className={props.className}
                data-testid="nav-trigger-mock"
                onClick={props.onClick}
                type="button"
            />
        ),
    },
}));

describe('<NavigationDao /> component', () => {
    // Reports a new width of the inline links, the only element the component observes.
    const resizeNavigationLinks = (width: number) => {
        const [callback] = jest.mocked(ResizeObserver).mock.lastCall!;
        act(() =>
            callback(
                [{ contentRect: { width } } as ResizeObserverEntry],
                {} as ResizeObserver,
            ),
        );
    };
    const cidToSrcSpy = jest.spyOn(ipfsUtils, 'cidToSrc');
    const hasSupportedPluginsSpy = jest.spyOn(daoUtils, 'hasSupportedPlugins');
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');
    const useDialogContextSpy = jest.spyOn(
        useDialogContext,
        'useDialogContext',
    );
    const useConnectionSpy = jest.spyOn(wagmi, 'useConnection');
    const useWalletConnectedSpy = jest.spyOn(
        UseWalletConnected,
        'useWalletConnected',
    );
    const useConnectWalletSpy = jest.spyOn(
        UseConnectWallet,
        'useConnectWallet',
    );
    const connect = jest.fn();

    beforeEach(() => {
        usePathnameSpy.mockReturnValue('');
        useConnectionSpy.mockReturnValue({} as wagmi.UseConnectionReturnType);
        useWalletConnectedSpy.mockReturnValue(false);
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        useConnectWalletSpy.mockReturnValue({ connect });
    });

    afterEach(() => {
        cidToSrcSpy.mockReset();
        hasSupportedPluginsSpy.mockReset();
        useDialogContextSpy.mockReset();
        useConnectionSpy.mockReset();
        useWalletConnectedSpy.mockReset();
        useConnectWalletSpy.mockReset();
        connect.mockReset();
    });

    const createTestComponent = (props?: Partial<INavigationDaoProps>) => {
        const completeProps: INavigationDaoProps = {
            dao: generateDao(),
            ...props,
        };

        return (
            <GukModulesProvider>
                <NavigationDao {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('renders the dao avatar and name', () => {
        const dao = generateDao({ avatar: 'ipfs://avatar-cid', name: 'MyDao' });
        cidToSrcSpy.mockReturnValue(dao.avatar!);
        render(createTestComponent({ dao }));
        const daoAvatar = screen.getByTestId('dao-avatar-mock');
        expect(daoAvatar).toBeInTheDocument();
        expect(daoAvatar.dataset.src).toEqual(dao.avatar);
        expect(screen.getByText(dao.name)).toBeInTheDocument();
    });

    it('renders only allowed navigation links (excluding dashboard and settings for row variant usage on desktop)', () => {
        hasSupportedPluginsSpy.mockReturnValue(true);

        const plugin = generateDaoPlugin({
            interfaceType: PluginInterfaceType.MULTISIG,
            isBody: true,
        });
        const dao = generateDao({ id: 'test', plugins: [plugin] });
        render(createTestComponent({ dao }));

        expect(
            screen.getByRole('link', { name: /navigationDao.link.proposals/ }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('link', { name: /navigationDao.link.members/ }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('link', { name: /navigationDao.link.assets/ }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('link', {
                name: /navigationDao.link.transactions/,
            }),
        ).toBeInTheDocument();

        expect(
            screen.queryByRole('link', {
                name: /navigationDao.link.dashboard/,
            }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('link', { name: /navigationDao.link.settings/ }),
        ).not.toBeInTheDocument();
    });

    it('hides the members and proposals links when DAO has no supported plugin', () => {
        hasSupportedPluginsSpy.mockReturnValue(false);
        render(createTestComponent({ id: 'test' }));
        expect(
            screen.queryByRole('link', { name: /navigationDao.link.members/ }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('link', {
                name: /navigationDao.link.proposals/,
            }),
        ).not.toBeInTheDocument();
    });

    it('renders a button to open the navigation dialog on narrow application panes', async () => {
        render(createTestComponent());
        const triggerButton = screen.getByTestId('nav-trigger-mock');
        expect(triggerButton).toBeInTheDocument();
        expect(triggerButton.className).toContain('md:hidden');
        await userEvent.click(triggerButton);
        expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('shows the permissions link in the dao dialog menu', async () => {
        render(createTestComponent());
        await userEvent.click(screen.getByTestId('nav-trigger-mock'));

        expect(
            screen.getByRole('link', {
                name: /navigationDao.link.permissions/,
            }),
        ).toHaveAttribute('href', '/dao/ethereum-mainnet/1234/permissions');
        expect(screen.getByTestId('icon-APP_PERMISSIONS')).toBeInTheDocument();
    });

    it('renders no link to explore all DAOs in the dao dialog menu', async () => {
        render(createTestComponent());
        await userEvent.click(screen.getByTestId('nav-trigger-mock'));

        const dialog = within(screen.getByRole('dialog'));
        expect(
            dialog.queryByRole('link', { name: /explore/i }),
        ).not.toBeInTheDocument();
    });

    it.each([
        { bar: 'collapsed', width: 0, dialogCount: 1 },
        { bar: 'expanded', width: 600, dialogCount: 0 },
    ])(
        'lists each inline link in the dialog $dialogCount time(s) while the navbar is $bar',
        async ({ width, dialogCount }) => {
            hasSupportedPluginsSpy.mockReturnValue(true);
            const dao = generateDao({
                name: 'Navigation test DAO',
                plugins: [
                    generateDaoPlugin({
                        interfaceType: PluginInterfaceType.MULTISIG,
                        isBody: true,
                    }),
                    generateDaoPlugin({
                        interfaceType: PluginInterfaceType.GAUGE_VOTER,
                    }),
                    generateDaoPlugin({
                        interfaceType: PluginInterfaceType.CAPITAL_DISTRIBUTOR,
                    }),
                ],
            });
            render(createTestComponent({ dao }));
            resizeNavigationLinks(width);
            await userEvent.click(
                screen.getByRole('button', { name: 'Navigation test DAO' }),
            );

            const dialog = within(screen.getByRole('dialog'));
            for (const name of [
                /navigationDao.link.proposals/,
                /navigationDao.link.members/,
                /navigationDao.link.assets/,
                /navigationDao.link.transactions/,
                /gaugeVoter.meta.link.gauges/,
                /capitalDistributor.meta.link.rewards/,
            ]) {
                expect(dialog.queryAllByRole('link', { name })).toHaveLength(
                    dialogCount,
                );
            }
            for (const link of ['dashboard', 'permissions', 'settings']) {
                expect(
                    dialog.getByRole('link', {
                        name: new RegExp(`navigationDao.link.${link}`),
                    }),
                ).toBeInTheDocument();
            }
        },
    );

    it('updates the open dialog when the navbar collapses and expands', async () => {
        const dao = generateDao({ name: 'Navigation test DAO' });
        render(createTestComponent({ dao }));
        resizeNavigationLinks(600);
        await userEvent.click(
            screen.getByRole('button', { name: 'Navigation test DAO' }),
        );

        const dialog = within(screen.getByRole('dialog'));
        const assets = { name: /navigationDao.link.assets/ };
        expect(dialog.queryByRole('link', assets)).not.toBeInTheDocument();

        resizeNavigationLinks(0);
        expect(dialog.getByRole('link', assets)).toBeInTheDocument();

        resizeNavigationLinks(600);
        expect(dialog.queryByRole('link', assets)).not.toBeInTheDocument();
    });

    it('renders a connect button connecting the wallet', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        render(createTestComponent());
        const button = screen.getByRole('button', { name: 'connect-mock' });
        expect(button).toBeInTheDocument();
        await userEvent.click(button);
        expect(connect).toHaveBeenCalledWith();
        expect(open).not.toHaveBeenCalled();
    });

    it('renders the user avatar on a button opening the user dialog', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        const address = '0x097d5e2325C2a98d3Adb0FE771ef66584698c59e';
        useConnectionSpy.mockReturnValue({
            address,
        } as unknown as wagmi.UseConnectionReturnType);
        useWalletConnectedSpy.mockReturnValue(true);
        render(createTestComponent());
        const button = screen.getByText(address);
        expect(button).toBeInTheDocument();
        await userEvent.click(button);
        expect(open).toHaveBeenCalledWith(ApplicationDialogId.USER);
    });

    describe('with the sidebar', () => {
        const useConnectedUserSpy = jest.spyOn(
            useConnectedUserModule,
            'useConnectedUser',
        );
        const address = '0x097d5e2325C2a98d3Adb0FE771ef66584698c59e';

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

        const daoAddress = '0x1234567890123456789012345678901234567890';
        // The address book knows the DAO by its name, as it does for every DAO the app has loaded.
        const renderWithDaoName = (dao: ReturnType<typeof generateDao>) =>
            render(
                <AddressResolutionProvider
                    entries={
                        new Map([
                            [
                                addressEntryKey(dao.address, 0),
                                [
                                    {
                                        label: 'Boundless',
                                        source: 'dao' as const,
                                    },
                                ],
                            ],
                        ])
                    }
                >
                    {createTestComponent({ dao, withSidebar: true })}
                </AddressResolutionProvider>,
            );
        // The sidebar: the navigation holding the account card.
        const getSidebar = () =>
            within(
                screen
                    .getByRole('button', {
                        name: /navigationSidebarAccount.connect/,
                    })
                    .closest('nav')!,
            );

        it('shows a named DAO once in the sidebar header, its short address under it', () => {
            const dao = generateDao({ address: daoAddress, name: 'Boundless' });
            renderWithDaoName(dao);
            const sidebar = getSidebar();

            expect(sidebar.getAllByText('Boundless')).toHaveLength(1);
            expect(
                sidebar.getByText(addressUtils.truncateAddress(dao.address)),
            ).toBeInTheDocument();
        });

        it('shows an unnamed DAO in the sidebar header by its address, named by the address book', () => {
            const dao = generateDao({ address: daoAddress, name: '' });
            renderWithDaoName(dao);

            expect(getSidebar().getByText('Boundless')).toBeInTheDocument();
        });

        it('connects the wallet from the sidebar connect button', async () => {
            render(createTestComponent({ withSidebar: true }));

            await userEvent.click(
                screen.getByRole('button', {
                    name: /navigationSidebarAccount.connect/,
                }),
            );

            expect(connect).toHaveBeenCalledWith();
        });

        it('opens the user menu without a To do item from the account card', async () => {
            const open = jest.fn();
            useDialogContextSpy.mockReturnValue(
                generateDialogContext({ open }),
            );
            useConnectionSpy.mockReturnValue({
                address,
            } as unknown as wagmi.UseConnectionReturnType);
            useWalletConnectedSpy.mockReturnValue(true);
            render(createTestComponent({ withSidebar: true }));

            await userEvent.click(
                screen.getByRole('button', { name: /0x097d…c59e/ }),
            );

            expect(screen.getByRole('menu')).toBeInTheDocument();
            expect(
                screen.queryByRole('menuitem', {
                    name: /navigationUserMenu.todos/,
                }),
            ).not.toBeInTheDocument();
            expect(open).not.toHaveBeenCalled();
        });
    });
});
