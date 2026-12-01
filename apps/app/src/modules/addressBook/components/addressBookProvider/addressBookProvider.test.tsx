import { AddressOutput } from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as NextNavigation from 'next/navigation';
import {
    type IWorkspace,
    workspaceService,
} from '@/modules/workspace/api/workspaceService';
import { WorkspaceDialogId } from '@/modules/workspace/constants/workspaceDialogId';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext, ReactQueryWrapper } from '@/shared/testUtils';
import { AddressBookProvider } from './addressBookProvider';

// The ENS resolver is tested alone; here it answers nothing, so no RPC call leaves the test.
jest.mock('../../utils/resolveAddress', () => ({
    createAddressResolver: () => () => Promise.resolve(null),
}));

describe('<AddressBookProvider /> component', () => {
    const useParamsSpy = jest.spyOn(NextNavigation, 'useParams');
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const openSpy = jest.fn();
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
            <ReactQueryWrapper client={new QueryClient()}>
                <AddressBookProvider>
                    <AddressOutput address={address} />
                </AddressBookProvider>
            </ReactQueryWrapper>,
        );

    beforeEach(() => {
        useParamsSpy.mockReturnValue({ workspaceId: 'current' });
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open: openSpy }),
        );
    });

    afterEach(() => {
        useParamsSpy.mockReset();
        useDialogContextSpy.mockReset();
        openSpy.mockReset();
        getWorkspaceListSpy.mockReset();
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
            within(await screen.findByRole('tooltip')).getByText('Mine'),
        ).toBeInTheDocument();
    });

    it('shows the names of the workspaces in the kit widgets, with no label passed', async () => {
        getWorkspaceListSpy.mockResolvedValue([workspace('Treasury')]);
        renderProvider();

        expect(await screen.findByText('Treasury')).toBeInTheDocument();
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
                name: 'Name this address',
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
                name: 'Name this address',
            }),
        );

        expect(openSpy).toHaveBeenCalledWith(WorkspaceDialogId.ALIAS, {
            params: { workspaceId: 'current', address, chainId: 8453 },
        });
    });

    it('leaves the workspace to the dialog when the page has none in its route', async () => {
        useParamsSpy.mockReturnValue({});
        getWorkspaceListSpy.mockResolvedValue([
            { ...workspace('Treasury'), aliases: [] },
        ]);
        renderProvider();

        await userEvent.click(
            await within(await openPopover()).findByRole('button', {
                name: 'Name this address',
            }),
        );

        expect(openSpy).toHaveBeenCalledWith(WorkspaceDialogId.ALIAS, {
            params: { workspaceId: undefined, address, chainId: undefined },
        });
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
                page: 'a workspace account page',
                params: {
                    workspaceId: 'current',
                    accountId: `${Network.BASE_MAINNET}-${address}`,
                },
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
                params: { workspaceId: 'current', accountId: 'all' },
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
});
