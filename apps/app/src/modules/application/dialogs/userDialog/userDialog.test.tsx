import type * as GovUiKit from '@aragon/gov-ui-kit';
import {
    AddressResolutionProvider,
    addressEntryKey,
    addressUtils,
    clipboardUtils,
    GukModulesProvider,
    IconType,
} from '@aragon/gov-ui-kit';
import * as AppKit from '@reown/appkit/react';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import * as wagmi from 'wagmi';
import * as ensModule from '@/modules/ens';
import * as workspaceQueryServiceModule from '@/modules/workspace/api/workspaceQueryService';
import {
    WorkspaceAccountInfoStatus,
    WorkspaceAccountInfoType,
} from '@/modules/workspace/api/workspaceQueryService';
import { Network } from '@/shared/api/daoService';
import * as useDialogContext from '@/shared/components/dialogProvider';
import { FeatureFlagsProvider } from '@/shared/components/featureFlagsProvider';
import type { FeatureFlagSnapshot } from '@/shared/featureFlags';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import { generateDialogContext } from '@/shared/testUtils';
import { type IUserDialogProps, UserDialog } from './userDialog';

jest.mock('@aragon/gov-ui-kit', () => ({
    ...jest.requireActual<typeof GovUiKit>('@aragon/gov-ui-kit'),
    MemberAvatar: () => <div data-testid="member-avatar-mock" />,
}));

describe('<UserDialog /> component', () => {
    const useDialogContextSpy = jest.spyOn(
        useDialogContext,
        'useDialogContext',
    );
    const useConnectionSpy = jest.spyOn(wagmi, 'useConnection');
    const useDisconnectSpy = jest.spyOn(AppKit, 'useDisconnect');
    const useEnsNameSpy = jest.spyOn(ensModule, 'useEnsName');
    const useEnsAvatarSpy = jest.spyOn(ensModule, 'useEnsAvatar');
    const clipboardCopySpy = jest.spyOn(clipboardUtils, 'copy');
    const replace = jest.fn();
    const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');
    const useParamsSpy = jest.spyOn(NextNavigation, 'useParams');
    const useWorkspaceAccountsSpy = jest.spyOn(
        workspaceQueryServiceModule,
        'useWorkspaceAccounts',
    );

    beforeEach(() => {
        useRouterSpy.mockReturnValue({
            replace,
        } as unknown as AppRouterInstance);
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        useParamsSpy.mockReturnValue({});
        useWorkspaceAccountsSpy.mockReturnValue(
            {} as ReturnType<
                typeof workspaceQueryServiceModule.useWorkspaceAccounts
            >,
        );
        useConnectionSpy.mockReturnValue(
            {} as unknown as wagmi.UseConnectionReturnType,
        );
        useDisconnectSpy.mockReturnValue({
            disconnect: jest.fn(),
        } as unknown as ReturnType<typeof AppKit.useDisconnect>);
        useEnsNameSpy.mockReturnValue({
            data: null,
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsName>);
        useEnsAvatarSpy.mockReturnValue({
            data: null,
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsAvatar>);
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        useConnectionSpy.mockReset();
        useDisconnectSpy.mockReset();
        useEnsNameSpy.mockReset();
        useEnsAvatarSpy.mockReset();
        clipboardCopySpy.mockReset();
        replace.mockReset();
        useRouterSpy.mockReset();
        useParamsSpy.mockReset();
        useWorkspaceAccountsSpy.mockReset();
    });

    const featureFlagsSnapshot: FeatureFlagSnapshot[] = [
        {
            key: 'aragonProfiles',
            name: 'Aragon Profiles',
            description: 'Enables Aragon Profile creation/edit flow.',
            enabled: true,
        },
    ];

    const buildSnapshot = (workspaces: boolean): FeatureFlagSnapshot[] => [
        ...featureFlagsSnapshot,
        {
            key: 'workspaces',
            name: 'Workspaces',
            description: 'Enables the workspace feature.',
            enabled: workspaces,
        },
    ];

    const createTestComponent = (
        props?: Partial<IUserDialogProps>,
        snapshot: FeatureFlagSnapshot[] = buildSnapshot(true),
    ) => {
        const completeProps: IUserDialogProps = {
            location: { id: 'test' },
            ...props,
        };

        return (
            <GukModulesProvider>
                <FeatureFlagsProvider initialSnapshot={snapshot}>
                    <UserDialog {...completeProps} />
                </FeatureFlagsProvider>
            </GukModulesProvider>
        );
    };

    describe('member profile link', () => {
        const userAddress = '0x95222290DD7278Aa3Ddd389Cc1E1d165CC4BAfe5';
        const accountAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
        const network = Network.ETHEREUM_MAINNET;

        const getProfileHref = () =>
            screen
                .getByTestId('member-avatar-mock')
                .closest('a')
                ?.getAttribute('href');

        // The account lookup of the route account, as it answers for a DAO or a Safe.
        const mockAccountType = (type: WorkspaceAccountInfoType) =>
            useWorkspaceAccountsSpy.mockReturnValue({
                data: [
                    {
                        network,
                        address: accountAddress,
                        type,
                        status: WorkspaceAccountInfoStatus.AVAILABLE,
                        indexed: true,
                        name: 'Account',
                    },
                ],
            } as ReturnType<
                typeof workspaceQueryServiceModule.useWorkspaceAccounts
            >);

        beforeEach(() => {
            useConnectionSpy.mockReturnValue({
                address: userAddress,
            } as unknown as wagmi.UseConnectionReturnType);
            mockAccountType(WorkspaceAccountInfoType.DAO);
        });

        // The dialog reads the account from the route it was opened on, as the page it was opened from named it, rather
        // than from the live URL, which can change while the dialog is open.
        const renderOnRoute = (route: DaoRoute) =>
            render(
                <DaoRouteContext.Provider value={route}>
                    {createTestComponent()}
                </DaoRouteContext.Provider>,
            );

        it('builds the link under the DAO of the legacy page it was opened on', () => {
            renderOnRoute({
                kind: 'dao',
                account: { network, address: 'mydao.dao.eth' },
            });

            expect(getProfileHref()).toEqual(
                `/dao/${network}/mydao.dao.eth/members/${userAddress}`,
            );
        });

        it('builds the link under the workspace account it was opened on, keeping the selection', () => {
            renderOnRoute({
                kind: 'workspace',
                ws: 'abc',
                scope: 'scope-id',
                account: { network, address: accountAddress.toLowerCase() },
            });

            expect(getProfileHref()).toEqual(
                `/account/${network}/${accountAddress}/members/${userAddress}?ws=abc&scope=scope-id`,
            );
        });

        it('ignores the account of the live URL, which a navigation can change while the dialog is open', () => {
            useParamsSpy.mockReturnValue({
                network,
                addressOrEns: 'other.dao.eth',
            });
            renderOnRoute({
                kind: 'workspace',
                ws: 'abc',
                account: { network, address: accountAddress },
            });

            expect(getProfileHref()).toEqual(
                `/account/${network}/${accountAddress}/members/${userAddress}?ws=abc`,
            );
        });

        it('builds no profile link on a Safe account, which has no member pages', () => {
            mockAccountType(WorkspaceAccountInfoType.SAFE);
            renderOnRoute({
                kind: 'workspace',
                ws: 'abc',
                account: { network, address: accountAddress },
            });

            expect(
                screen.getByTestId('member-avatar-mock').closest('a'),
            ).toBeNull();
        });

        it('builds no profile link on a page that names no account', () => {
            renderOnRoute({ kind: 'workspace', ws: 'abc' });

            expect(
                screen.getByTestId('member-avatar-mock').closest('a'),
            ).toBeNull();
        });
    });

    it('renders empty container when address is not defined', () => {
        useConnectionSpy.mockReturnValue({
            address: undefined,
        } as unknown as wagmi.UseConnectionReturnType);
        const { container } = render(createTestComponent());
        expect(container).toBeEmptyDOMElement();
    });

    it('renders the connected user avatar, ens name and address', () => {
        const address = '0x95222290DD7278Aa3Ddd389Cc1E1d165CC4BAfe5';
        const ensName = 'name.eth';
        useConnectionSpy.mockReturnValue({
            address,
        } as unknown as wagmi.UseConnectionReturnType);
        useEnsNameSpy.mockReturnValue({
            data: ensName,
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsName>);
        render(createTestComponent());
        expect(screen.getByTestId('member-avatar-mock')).toBeInTheDocument();
        expect(screen.getByText(ensName)).toBeInTheDocument();
        expect(
            screen.getByText(addressUtils.truncateAddress(address)),
        ).toBeInTheDocument();
    });

    it('shows the profile name once, beside the plain short address, when the address book also names the address', () => {
        const address = '0x95222290DD7278Aa3Ddd389Cc1E1d165CC4BAfe5';
        useConnectionSpy.mockReturnValue({
            address,
        } as unknown as wagmi.UseConnectionReturnType);
        useEnsNameSpy.mockReturnValue({
            data: 'name.eth',
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsName>);
        const entries = new Map([
            [
                addressEntryKey(address, 0),
                [{ label: 'Ops wallet', source: 'workspace' as const }],
            ],
        ]);

        render(
            <AddressResolutionProvider entries={entries}>
                {createTestComponent()}
            </AddressResolutionProvider>,
        );

        expect(screen.getByText('name.eth')).toBeInTheDocument();
        expect(
            screen.getByText(addressUtils.truncateAddress(address)),
        ).toBeInTheDocument();
        expect(screen.queryByText('Ops wallet')).not.toBeInTheDocument();
    });

    it('names the user address from the address book when it has no profile', () => {
        const address = '0x95222290DD7278Aa3Ddd389Cc1E1d165CC4BAfe5';
        useConnectionSpy.mockReturnValue({
            address,
        } as unknown as wagmi.UseConnectionReturnType);
        const entries = new Map([
            [
                addressEntryKey(address, 0),
                [{ label: 'Ops wallet', source: 'workspace' as const }],
            ],
        ]);

        render(
            <AddressResolutionProvider entries={entries}>
                {createTestComponent()}
            </AddressResolutionProvider>,
        );

        expect(screen.getByText('Ops wallet')).toBeInTheDocument();
    });

    it('only renders the user address when it is not linked to an ENS name', () => {
        const address = '0x95222290DD7278Aa3Ddd389Cc1E1d165CC4BAfe5';
        useConnectionSpy.mockReturnValue({
            address,
        } as unknown as wagmi.UseConnectionReturnType);
        render(createTestComponent());
        expect(
            screen.getByText(addressUtils.truncateAddress(address)),
        ).toBeInTheDocument();
    });

    it('always renders the logout icon button', () => {
        useConnectionSpy.mockReturnValue({
            address: '0x123',
        } as unknown as wagmi.UseConnectionReturnType);
        render(createTestComponent());
        expect(screen.getByTestId(IconType.LOGOUT)).toBeInTheDocument();
    });

    it('renders the edit icon button only when user has an ENS name', () => {
        useConnectionSpy.mockReturnValue({
            address: '0x123',
        } as unknown as wagmi.UseConnectionReturnType);
        useEnsNameSpy.mockReturnValue({
            data: 'name.eth',
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsName>);
        render(createTestComponent());
        expect(screen.getByTestId(IconType.PEN)).toBeInTheDocument();
        expect(screen.getByTestId(IconType.LOGOUT)).toBeInTheDocument();
    });

    it('renders My DAOs and Create Aragon profile buttons when user has no ENS name', () => {
        const address = '0x95222290DD7278Aa3Ddd389Cc1E1d165CC4BAfe5';
        useConnectionSpy.mockReturnValue({
            address,
        } as unknown as wagmi.UseConnectionReturnType);
        render(createTestComponent());
        expect(
            screen.getByText(/app.application.userDialog.myDaos/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/app.application.userDialog.createAragonProfile/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/app.application.userDialog.description/),
        ).toBeInTheDocument();
    });

    it('renders only My DAOs button when user has an ENS name', () => {
        useConnectionSpy.mockReturnValue({
            address: '0x123',
        } as unknown as wagmi.UseConnectionReturnType);
        useEnsNameSpy.mockReturnValue({
            data: 'name.eth',
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsName>);
        render(createTestComponent());
        expect(
            screen.getByText(/app.application.userDialog.myDaos/),
        ).toBeInTheDocument();
        expect(
            screen.queryByText(
                /app.application.userDialog.createAragonProfile/,
            ),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByText(/app.application.userDialog.description/),
        ).not.toBeInTheDocument();
    });

    it('opens the Aragon profile dialog when clicking the edit icon button', async () => {
        const open = jest.fn();
        useConnectionSpy.mockReturnValue({
            address: '0x123',
        } as unknown as wagmi.UseConnectionReturnType);
        useEnsNameSpy.mockReturnValue({
            data: 'name.eth',
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsName>);
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        render(createTestComponent());

        await userEvent.click(screen.getByTestId(IconType.PEN));
        expect(open).toHaveBeenCalled();
    });

    it('disconnects without navigating away when logout is clicked', async () => {
        const disconnect = jest.fn().mockResolvedValue(undefined);
        useConnectionSpy.mockReturnValue({
            address: '0x123',
        } as unknown as wagmi.UseConnectionReturnType);
        useEnsNameSpy.mockReturnValue({
            data: 'name.eth',
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsName>);
        useDisconnectSpy.mockReturnValue({
            disconnect,
        } as unknown as ReturnType<typeof AppKit.useDisconnect>);
        render(createTestComponent());

        await userEvent.click(screen.getByTestId(IconType.LOGOUT));

        expect(disconnect).toHaveBeenCalled();
        // Workspaces are on here, so the home route is the sign-in landing.
        await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    });

    it('closes the dialog when the user disconnects', () => {
        const close = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ close }));
        useConnectionSpy
            .mockReturnValueOnce({
                address: '0x123',
            } as unknown as wagmi.UseConnectionReturnType)
            .mockReturnValueOnce({
                address: null,
            } as unknown as wagmi.UseConnectionReturnType);
        const { rerender } = render(createTestComponent());
        rerender(createTestComponent());
        expect(close).toHaveBeenCalled();
    });
    it('stays on the page after logout when workspaces are off, where the home route is Explore', async () => {
        const disconnect = jest.fn().mockResolvedValue(undefined);
        useConnectionSpy.mockReturnValue({
            address: '0x123',
        } as unknown as wagmi.UseConnectionReturnType);
        useEnsNameSpy.mockReturnValue({
            data: 'name.eth',
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsName>);
        useDisconnectSpy.mockReturnValue({
            disconnect,
        } as unknown as ReturnType<typeof AppKit.useDisconnect>);

        render(createTestComponent(undefined, buildSnapshot(false)));

        await userEvent.click(screen.getByTestId(IconType.LOGOUT));

        await waitFor(() => expect(disconnect).toHaveBeenCalled());
        expect(replace).not.toHaveBeenCalled();
    });
});
