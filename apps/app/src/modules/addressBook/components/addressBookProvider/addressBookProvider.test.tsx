import {
    AddressOutput,
    GukModulesProvider,
    type IAddressPickerContext,
    useAddressPicker,
} from '@aragon/gov-ui-kit';
import { QueryClient, useQuery } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as NextNavigation from 'next/navigation';
import type { ReactNode } from 'react';
import { zeroAddress } from 'viem';
import { ANY_ADDR } from '@/modules/settings/constants/permissionSentinels';
import {
    WorkspaceAccountInfoStatus,
    WorkspaceAccountInfoType,
    workspaceQueryService,
} from '@/modules/workspace/api/workspaceQueryService';
import {
    type IWorkspace,
    WorkspaceAccountType,
    workspaceService,
} from '@/modules/workspace/api/workspaceService';
import { WorkspaceAccountAvatar } from '@/modules/workspace/components/workspaceAccountAvatar';
import { WorkspaceDialogId } from '@/modules/workspace/constants/workspaceDialogId';
import {
    daoOptions,
    daoService,
    Network,
    PluginInterfaceType,
} from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import * as featureFlagsProvider from '@/shared/components/featureFlagsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import {
    generateDao,
    generateDaoPlugin,
    generateDialogContext,
} from '@/shared/testUtils';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { AddressBookProvider } from './addressBookProvider';

// The avatar looks ENS up through wagmi: it stands in here, with the source the provider gives it.
jest.mock('@aragon/gov-ui-kit', () => ({
    ...jest.requireActual<object>('@aragon/gov-ui-kit'),
    MemberAvatar: (props: { avatarSrc?: string }) => (
        <span data-src={props.avatarSrc} data-testid="member-avatar-mock" />
    ),
}));

jest.mock('@/modules/workspace/components/workspaceAccountAvatar', () => ({
    WorkspaceAccountAvatar: jest.fn(() => (
        <span data-testid="workspace-account-avatar-mock" />
    )),
}));

// The ENS resolver is tested alone; here it answers nothing, so no RPC call leaves the test.
jest.mock('../../utils/resolveAddress', () => ({
    createAddressResolver: () => () => Promise.resolve([]),
}));

describe('<AddressBookProvider /> component', () => {
    const useParamsSpy = jest.spyOn(NextNavigation, 'useParams');
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const openSpy = jest.fn();
    const useFeatureFlagsSpy = jest.spyOn(
        featureFlagsProvider,
        'useFeatureFlags',
    );
    const mockWorkspacesFlag = (enabled: boolean) =>
        useFeatureFlagsSpy.mockReturnValue({
            snapshot: [],
            isEnabled: (key) => key === 'workspaces' && enabled,
            setOverride: jest.fn(),
        });
    const getWorkspaceListSpy = jest.spyOn(
        workspaceService,
        'getWorkspaceList',
    );
    const address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

    const workspace = (name: string, id = 'current'): IWorkspace => ({
        id,
        name: 'Mine',
        description: '',
        avatar: null,
        links: [],
        accounts: [],
        targets: [],
        aliases: [{ address, name, network: null, updatedAt: 1 }],
    });

    const renderProvider = () =>
        render(
            <GukModulesProvider queryClient={new QueryClient()}>
                <AddressBookProvider>
                    <AddressOutput address={address} />
                </AddressBookProvider>
            </GukModulesProvider>,
        );

    beforeEach(() => {
        useParamsSpy.mockReturnValue({ workspaceId: 'current' });
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open: openSpy }),
        );
        mockWorkspacesFlag(true);
    });

    afterEach(() => {
        useParamsSpy.mockReset();
        useDialogContextSpy.mockReset();
        openSpy.mockReset();
        getWorkspaceListSpy.mockReset();
        useFeatureFlagsSpy.mockReset();
    });

    // The button that names an address sits in the popover of the address.
    const openPopover = async () => {
        await userEvent.hover(
            screen.getByRole('button', { name: '0xd8dA…6045' }),
        );
        return screen.findByRole('tooltip');
    };

    it('names the open workspace on the source line of its own names', async () => {
        getWorkspaceListSpy.mockResolvedValue([workspace('Treasury')]);
        renderProvider();

        await userEvent.hover(
            await screen.findByRole('button', {
                name: 'Treasury, show address',
            }),
        );

        expect(
            within(await screen.findByRole('tooltip')).getByText('in Mine'),
        ).toBeInTheDocument();
    });

    it('shows the avatar you saved for the address in its popover, else leaves it to ENS and the blockie', async () => {
        const avatar = 'ipfs://QmX4q3fu1QkSfdVFUAmSUWziCmnXtitp2TVKLbrFVBcPvv';
        const saved = workspace('Treasury');
        saved.aliases = [{ ...saved.aliases![0], avatar }];
        getWorkspaceListSpy.mockResolvedValue([saved]);
        const { unmount } = renderProvider();

        await userEvent.hover(
            await screen.findByRole('button', {
                name: 'Treasury, show address',
            }),
        );
        const popover = await screen.findByRole('tooltip');
        expect(
            within(popover).getByTestId('member-avatar-mock').dataset.src,
        ).toEqual(ipfsUtils.cidToSrc(avatar));
        unmount();

        getWorkspaceListSpy.mockResolvedValue([workspace('Treasury')]);
        renderProvider();
        await userEvent.hover(
            await screen.findByRole('button', {
                name: 'Treasury, show address',
            }),
        );
        const unsaved = await screen.findByRole('tooltip');
        expect(
            within(unsaved).getByTestId('member-avatar-mock').dataset.src,
        ).toBeUndefined();
    });

    describe('avatars of workspace accounts', () => {
        const getDaoSpy = jest.spyOn(daoService, 'getDao');
        const getAccountsSpy = jest.spyOn(workspaceQueryService, 'getAccounts');

        const withAccount = (type: WorkspaceAccountType): IWorkspace => ({
            ...workspace('Treasury'),
            accounts: [
                {
                    id: `${Network.BASE_MAINNET}-${address}`,
                    type,
                    address,
                    network: Network.BASE_MAINNET,
                },
            ],
        });

        beforeEach(() => {
            useParamsSpy.mockReturnValue({
                workspaceId: 'current',
                network: Network.BASE_MAINNET,
            });
            getAccountsSpy.mockResolvedValue([]);
        });

        afterEach(() => {
            getDaoSpy.mockReset();
            getAccountsSpy.mockReset();
            jest.mocked(WorkspaceAccountAvatar).mockClear();
        });

        const openTreasuryPopover = async () => {
            await userEvent.hover(
                await screen.findByRole('button', {
                    name: 'Treasury, show address',
                }),
            );
            return screen.findByRole('tooltip');
        };

        it.each([
            ['on another network', Network.ETHEREUM_MAINNET, false],
            ['with no network known', undefined, true],
        ])(
            'uses the account avatar of a Safe on Base in a popover %s only when it can be that account',
            async (_, network, isAccount) => {
                useParamsSpy.mockReturnValue({
                    workspaceId: 'current',
                    network,
                });
                getWorkspaceListSpy.mockResolvedValue([
                    withAccount(WorkspaceAccountType.SAFE),
                ]);
                renderProvider();

                const popover = await openTreasuryPopover();
                expect(
                    within(popover).queryByTestId(
                        'workspace-account-avatar-mock',
                    ) != null,
                ).toBe(isAccount);
                expect(
                    within(popover).queryByTestId('member-avatar-mock') != null,
                ).toBe(!isAccount);
                if (isAccount) {
                    expect(WorkspaceAccountAvatar).toHaveBeenLastCalledWith(
                        expect.objectContaining({
                            type: WorkspaceAccountType.SAFE,
                            avatar: undefined,
                        }),
                        undefined,
                    );
                }
            },
        );

        it('shows the avatar of a DAO account, named for its initials', async () => {
            const avatar =
                'ipfs://QmX4q3fu1QkSfdVFUAmSUWziCmnXtitp2TVKLbrFVBcPvv';
            getDaoSpy.mockResolvedValue(
                generateDao({
                    address,
                    network: Network.BASE_MAINNET,
                    name: 'Lido DAO',
                    avatar,
                }),
            );
            getWorkspaceListSpy.mockResolvedValue([
                withAccount(WorkspaceAccountType.DAO),
            ]);
            renderProvider();

            await openTreasuryPopover();
            await waitFor(() =>
                expect(WorkspaceAccountAvatar).toHaveBeenLastCalledWith(
                    expect.objectContaining({
                        type: WorkspaceAccountType.DAO,
                        avatar,
                        // Your name for the account comes first.
                        name: 'Treasury',
                    }),
                    undefined,
                ),
            );
        });
    });

    it('shows the names of the workspaces in the kit widgets, with no label passed', async () => {
        getWorkspaceListSpy.mockResolvedValue([workspace('Treasury')]);
        renderProvider();

        expect(await screen.findByText('Treasury')).toBeInTheDocument();
    });

    it("opens the explorer page of the address on the page's network from the popover", async () => {
        useParamsSpy.mockReturnValue({
            workspaceId: 'current',
            network: Network.BASE_MAINNET,
        });
        getWorkspaceListSpy.mockResolvedValue([workspace('Treasury')]);
        renderProvider();

        await userEvent.hover(
            await screen.findByRole('button', {
                name: 'Treasury, show address',
            }),
        );
        const popover = await screen.findByRole('tooltip');
        expect(
            within(popover).getByRole('link', {
                name: 'Open in block explorer',
            }),
        ).toHaveAttribute(
            'href',
            `${networkDefinitions[Network.BASE_MAINNET].blockExplorers?.default.url}/address/${address}`,
        );
    });

    it('shows the short address while there are no names', async () => {
        getWorkspaceListSpy.mockResolvedValue([]);
        renderProvider();

        await waitFor(() => expect(getWorkspaceListSpy).toHaveBeenCalled());
        expect(screen.getByText('0xd8dA…6045')).toBeInTheDocument();
    });

    it('shows no edit button without a workspace to save the name in', async () => {
        getWorkspaceListSpy.mockResolvedValue([]);
        renderProvider();

        await waitFor(() => expect(getWorkspaceListSpy).toHaveBeenCalled());
        expect(
            within(await openPopover()).queryByRole('button', {
                name: 'Edit name',
            }),
        ).not.toBeInTheDocument();
    });

    it('shows the names but no edit button with the workspaces flag off', async () => {
        mockWorkspacesFlag(false);
        getWorkspaceListSpy.mockResolvedValue([workspace('Treasury')]);
        renderProvider();

        await userEvent.hover(
            await screen.findByRole('button', {
                name: 'Treasury, show address',
            }),
        );

        const popover = await screen.findByRole('tooltip');
        expect(within(popover).getByText('in Mine')).toBeInTheDocument();
        expect(
            within(popover).queryByRole('button', {
                name: 'Edit name',
            }),
        ).not.toBeInTheDocument();
    });

    it('opens the dialog that names an unnamed address in the current workspace, with the page network', async () => {
        useParamsSpy.mockReturnValue({
            workspaceId: 'current',
            network: Network.BASE_MAINNET,
        });
        getWorkspaceListSpy.mockResolvedValue([
            { ...workspace('Treasury'), aliases: [] },
        ]);
        renderProvider();

        await userEvent.click(
            await within(await openPopover()).findByRole('button', {
                name: 'Edit name',
            }),
        );

        expect(openSpy).toHaveBeenCalledWith(WorkspaceDialogId.ALIAS, {
            params: { workspaceId: 'current', address, chainId: 8453 },
        });
    });

    it.each([
        ['the any-address sentinel', ANY_ADDR, false],
        ['the zero address', zeroAddress, false],
        ['an ordinary address', address, true],
    ])(
        'offers to name %s only when it is an address',
        async (_, shown, hasPencil) => {
            getWorkspaceListSpy.mockResolvedValue([
                { ...workspace('Treasury'), aliases: [] },
            ]);
            render(
                <GukModulesProvider queryClient={new QueryClient()}>
                    <AddressBookProvider>
                        <AddressOutput address={shown} />
                    </AddressBookProvider>
                </GukModulesProvider>,
            );

            // The edit button waits for the workspace list: wait for it before looking.
            await waitFor(() => expect(getWorkspaceListSpy).toHaveBeenCalled());
            await act(async () => undefined);
            await userEvent.hover(screen.getByRole('button'));
            const popover = await screen.findByRole('tooltip');

            expect(
                within(popover).queryAllByRole('button', {
                    name: 'Edit name',
                }),
            ).toHaveLength(hasPencil ? 1 : 0);
        },
    );

    it('leaves the workspace to the dialog when the page has none in its route', async () => {
        useParamsSpy.mockReturnValue({});
        getWorkspaceListSpy.mockResolvedValue([
            { ...workspace('Treasury'), aliases: [] },
        ]);
        renderProvider();

        await userEvent.click(
            await within(await openPopover()).findByRole('button', {
                name: 'Edit name',
            }),
        );

        expect(openSpy).toHaveBeenCalledWith(WorkspaceDialogId.ALIAS, {
            params: { workspaceId: undefined, address, chainId: undefined },
        });
    });

    it('leaves the workspace to the dialog on the page of a workspace the registry does not hold', async () => {
        // A workspace settings page whose workspace is unknown: no fallback to the default workspace.
        const usePathnameSpy = jest
            .spyOn(NextNavigation, 'usePathname')
            .mockReturnValue('/workspace/unknown/settings');
        useParamsSpy.mockReturnValue({ workspaceId: 'unknown' });
        getWorkspaceListSpy.mockResolvedValue([
            { ...workspace('Treasury'), aliases: [] },
        ]);
        renderProvider();

        await userEvent.click(
            await within(await openPopover()).findByRole('button', {
                name: 'Edit name',
            }),
        );

        expect(openSpy).toHaveBeenCalledWith(WorkspaceDialogId.ALIAS, {
            params: { workspaceId: undefined, address, chainId: undefined },
        });
        usePathnameSpy.mockRestore();
    });

    it('follows the other tabs: a change of the registry in storage reloads the names', async () => {
        getWorkspaceListSpy.mockResolvedValue([workspace('Treasury')]);
        renderProvider();
        await screen.findByText('Treasury');

        getWorkspaceListSpy.mockResolvedValue([workspace('Vault')]);
        act(() => {
            window.dispatchEvent(
                new StorageEvent('storage', { key: 'aragon-workspaces' }),
            );
        });

        expect(await screen.findByText('Vault')).toBeInTheDocument();
    });

    it('reloads the names when the storage is cleared in another tab', async () => {
        getWorkspaceListSpy.mockResolvedValue([workspace('Treasury')]);
        renderProvider();
        await screen.findByText('Treasury');

        getWorkspaceListSpy.mockResolvedValue([]);
        act(() => {
            window.dispatchEvent(new StorageEvent('storage', { key: null }));
        });

        await waitFor(() =>
            expect(screen.queryByText('Treasury')).not.toBeInTheDocument(),
        );
    });

    it('ignores storage changes of other keys', async () => {
        getWorkspaceListSpy.mockResolvedValue([workspace('Treasury')]);
        renderProvider();
        await screen.findByText('Treasury');
        const calls = getWorkspaceListSpy.mock.calls.length;

        act(() => {
            window.dispatchEvent(
                new StorageEvent('storage', { key: 'something-else' }),
            );
        });

        expect(getWorkspaceListSpy).toHaveBeenCalledTimes(calls);
    });

    describe('network of the page', () => {
        // A name saved for Base only: it shows on the pages about Base.
        const baseWorkspace: IWorkspace = {
            ...workspace('Treasury'),
            aliases: [
                {
                    address,
                    name: 'Treasury',
                    network: Network.BASE_MAINNET,
                    updatedAt: 1,
                },
            ],
        };

        it.each([
            {
                page: 'a DAO page',
                params: { network: Network.BASE_MAINNET },
            },
            {
                page: 'an account page',
                params: { network: Network.BASE_MAINNET, address },
            },
        ])(
            'names the addresses of $page on its network',
            async ({ params }) => {
                useParamsSpy.mockReturnValue(params);
                getWorkspaceListSpy.mockResolvedValue([baseWorkspace]);
                renderProvider();

                expect(await screen.findByText('Treasury')).toBeInTheDocument();
            },
        );

        // A page with no network gets no chain id. What it then shows is the kit's rule, kept in one place
        // (`AddressResolutionStore.pick`): today, only names saved for all networks.
        it.each([
            {
                page: 'a page of another network',
                params: { network: Network.ETHEREUM_MAINNET },
            },
            {
                page: 'the all-accounts pages',
                params: {},
            },
            {
                page: 'a page with an unknown network',
                params: { network: 'unknown-network' },
            },
        ])(
            'does not use a network-specific name on $page',
            async ({ params }) => {
                useParamsSpy.mockReturnValue(params);
                getWorkspaceListSpy.mockResolvedValue([baseWorkspace]);
                renderProvider();

                await waitFor(() =>
                    expect(getWorkspaceListSpy).toHaveBeenCalled(),
                );
                expect(screen.getByText('0xd8dA…6045')).toBeInTheDocument();
            },
        );
    });

    describe('names of DAOs', () => {
        const daoAddress = '0x1111111111111111111111111111111111111111';
        const pluginAddress = '0x2222222222222222222222222222222222222222';
        const safeAddress = '0x3333333333333333333333333333333333333333';
        const getDaoSpy = jest.spyOn(daoService, 'getDao');
        const getAccountsSpy = jest.spyOn(workspaceQueryService, 'getAccounts');
        const dao = generateDao({
            address: daoAddress,
            network: Network.BASE_MAINNET,
            name: 'Lido DAO',
            ens: 'lido.dao.eth',
            plugins: [
                generateDaoPlugin({ address: pluginAddress, name: 'Council' }),
                generateDaoPlugin({
                    address: safeAddress,
                    interfaceType: PluginInterfaceType.SAFE,
                }),
            ],
        });

        const renderAddresses = (queryClient: QueryClient) =>
            render(
                <GukModulesProvider queryClient={queryClient}>
                    <AddressBookProvider>
                        <AddressOutput address={daoAddress} />
                        <AddressOutput address={pluginAddress} />
                        <AddressOutput address={safeAddress} />
                    </AddressBookProvider>
                </GukModulesProvider>,
            );

        afterEach(() => {
            getDaoSpy.mockReset();
            getAccountsSpy.mockReset();
        });

        it.each([
            ['address', daoAddress],
            ['ENS name', 'lido.dao.eth'],
        ])(
            'names the DAO of a route by %s and its plugins once its layout loaded it, with no request of its own',
            async (_, addressOrEns) => {
                useParamsSpy.mockReturnValue({
                    network: Network.BASE_MAINNET,
                    addressOrEns,
                });
                getWorkspaceListSpy.mockResolvedValue([]);
                const queryClient = new QueryClient();
                renderAddresses(queryClient);

                // The layout fills the cache below the provider.
                act(() => {
                    queryClient.setQueryData(
                        daoOptions({
                            urlParams: {
                                id: `${Network.BASE_MAINNET}-${daoAddress}`,
                            },
                        }).queryKey,
                        dao,
                    );
                });

                expect(await screen.findByText('Lido DAO')).toBeInTheDocument();
                expect(screen.getByText('Council')).toBeInTheDocument();
                // A Safe plugin has no name of its own.
                expect(screen.getByText('0x3333…3333')).toBeInTheDocument();
                expect(getDaoSpy).not.toHaveBeenCalled();
            },
        );

        it('never updates itself while a child that mounts the route DAO query renders', async () => {
            useParamsSpy.mockReturnValue({
                network: Network.BASE_MAINNET,
                addressOrEns: daoAddress,
            });
            getWorkspaceListSpy.mockResolvedValue([]);
            const consoleErrorSpy = jest.spyOn(console, 'error');
            // As a layout hydrating the DAO does: the query is built with its data while the child renders.
            const DaoChild = () => {
                const { data } = useQuery({
                    ...daoOptions({
                        urlParams: {
                            id: `${Network.BASE_MAINNET}-${daoAddress}`,
                        },
                    }),
                    initialData: dao,
                    // Fresh, as hydrated data is: nothing is fetched.
                    staleTime: Number.POSITIVE_INFINITY,
                });

                return <p>{data?.name}</p>;
            };

            const queryClient = new QueryClient();
            const renderTree = (child?: ReactNode) => (
                <GukModulesProvider queryClient={queryClient}>
                    <AddressBookProvider>{child}</AddressBookProvider>
                </GukModulesProvider>
            );
            // The child mounts once the provider listens to the cache, as a page does under the root provider.
            const { rerender } = render(renderTree());
            await waitFor(() => expect(getWorkspaceListSpy).toHaveBeenCalled());
            rerender(renderTree(<DaoChild />));

            expect(await screen.findByText('Lido DAO')).toBeInTheDocument();
            expect(consoleErrorSpy).not.toHaveBeenCalled();
            consoleErrorSpy.mockRestore();
        });

        it('names the route DAO when the workspaces fail to load', async () => {
            useParamsSpy.mockReturnValue({
                network: Network.BASE_MAINNET,
                addressOrEns: daoAddress,
            });
            getWorkspaceListSpy.mockRejectedValue(new Error('storage'));
            const queryClient = new QueryClient({
                defaultOptions: { queries: { retry: false } },
            });
            queryClient.setQueryData(
                daoOptions({
                    urlParams: {
                        id: `${Network.BASE_MAINNET}-${daoAddress}`,
                    },
                }).queryKey,
                dao,
            );
            renderAddresses(queryClient);

            expect(await screen.findByText('Lido DAO')).toBeInTheDocument();
        });

        it('does not name another DAO in the cache', async () => {
            useParamsSpy.mockReturnValue({
                network: Network.ETHEREUM_MAINNET,
                addressOrEns: daoAddress,
            });
            getWorkspaceListSpy.mockResolvedValue([]);
            const queryClient = new QueryClient();
            queryClient.setQueryData(
                daoOptions({ urlParams: { id: 'other' } }).queryKey,
                dao,
            );
            renderAddresses(queryClient);

            await waitFor(() => expect(getWorkspaceListSpy).toHaveBeenCalled());
            expect(screen.queryByText('Lido DAO')).not.toBeInTheDocument();
        });

        const daoAccount = {
            id: `${Network.BASE_MAINNET}-${daoAddress}`,
            type: WorkspaceAccountType.DAO,
            address: daoAddress,
            network: Network.BASE_MAINNET,
        };

        it('names the DAO accounts of the workspace of the page, on their network', async () => {
            // An account page of the default workspace: the URL names no workspace.
            const usePathnameSpy = jest
                .spyOn(NextNavigation, 'usePathname')
                .mockReturnValue(
                    `/account/${Network.BASE_MAINNET}/${daoAddress}/overview`,
                );
            useParamsSpy.mockReturnValue({
                network: Network.BASE_MAINNET,
                address: daoAddress,
            });
            getWorkspaceListSpy.mockResolvedValue([
                { ...workspace('Treasury'), accounts: [daoAccount] },
            ]);
            getAccountsSpy.mockResolvedValue([
                {
                    address: daoAddress,
                    network: Network.BASE_MAINNET,
                    type: WorkspaceAccountInfoType.DAO,
                    status: WorkspaceAccountInfoStatus.AVAILABLE,
                    indexed: true,
                    name: 'Lido DAO',
                },
            ]);
            renderAddresses(new QueryClient());

            expect(await screen.findByText('Lido DAO')).toBeInTheDocument();
            expect(getAccountsSpy).toHaveBeenCalledTimes(1);
            usePathnameSpy.mockRestore();
        });

        it('looks no accounts up for a workspace the route does not name', async () => {
            useParamsSpy.mockReturnValue({});
            getWorkspaceListSpy.mockResolvedValue([
                { ...workspace('Treasury'), accounts: [daoAccount] },
            ]);
            renderAddresses(new QueryClient());

            await waitFor(() => expect(getWorkspaceListSpy).toHaveBeenCalled());
            expect(getAccountsSpy).not.toHaveBeenCalled();
        });
    });

    describe('address picker', () => {
        let picker: IAddressPickerContext | undefined;
        const PickerProbe = () => {
            picker = useAddressPicker();
            return null;
        };

        const renderPicker = () =>
            render(
                <GukModulesProvider queryClient={new QueryClient()}>
                    <AddressBookProvider>
                        <PickerProbe />
                    </AddressBookProvider>
                </GukModulesProvider>,
            );

        it('offers the names of the workspaces, the current one first and tagged, with the workspaces flag on', async () => {
            getWorkspaceListSpy.mockResolvedValue([
                { ...workspace('Ops', 'other'), name: 'Other' },
                workspace('Treasury'),
            ]);
            renderPicker();

            await waitFor(() => expect(picker?.groups).toHaveLength(2));
            expect(picker?.groups[0]).toEqual(
                expect.objectContaining({
                    id: 'current',
                    isCurrent: true,
                    info: 'app.workspace.addressBook.addressPicker.currentWorkspace',
                    rows: [{ address, chainId: 0 }],
                }),
            );
            expect(picker?.groups[1]).toEqual(
                expect.objectContaining({
                    id: 'other',
                    label: 'Other',
                    info: undefined,
                }),
            );
        });

        it('offers no names and no "Add address" with the workspaces flag off', async () => {
            mockWorkspacesFlag(false);
            getWorkspaceListSpy.mockResolvedValue([workspace('Treasury')]);
            renderPicker();

            await waitFor(() => expect(getWorkspaceListSpy).toHaveBeenCalled());
            await act(async () => undefined);
            expect(picker?.groups).toEqual([]);
            expect(picker?.onAdd).toBeUndefined();
        });

        it('offers the recent addresses of this device, with the workspaces flag off too', () => {
            mockWorkspacesFlag(false);
            getWorkspaceListSpy.mockResolvedValue([]);
            renderPicker();

            act(() => picker?.recent?.onRecord({ address, chainId: 1 }));
            expect(picker?.recent?.rows).toEqual([{ address, chainId: 1 }]);

            act(() => picker?.recent?.onRemove({ address, chainId: 1 }));
            expect(picker?.recent?.rows).toEqual([]);
            localStorage.clear();
        });

        it('adds an address through the dialog that names it, and gives back the saved address', async () => {
            getWorkspaceListSpy.mockResolvedValue([workspace('Treasury')]);
            renderPicker();
            await waitFor(() => expect(picker?.onAdd).toBeDefined());

            const saved = picker?.onAdd?.({ name: 'Nadia', chainId: 1 });
            expect(openSpy).toHaveBeenCalledWith(WorkspaceDialogId.ALIAS, {
                params: expect.objectContaining({
                    workspaceId: 'current',
                    name: 'Nadia',
                    chainId: 1,
                }),
                stack: true,
            });

            const [, { params }] = openSpy.mock.calls[0] as [
                string,
                { params: { onDone: (address?: string) => void } },
            ];
            params.onDone(address);
            await expect(saved).resolves.toEqual(address);
        });
    });
});
