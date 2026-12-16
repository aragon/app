import { addressUtils, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { generateDialogContext } from '@/shared/testUtils';
import type { IWorkspace, IWorkspaceAlias } from '../../api/workspaceService';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import { WorkspaceAdminAddressBook } from './workspaceAdminAddressBook';

describe('<WorkspaceAdminAddressBook /> component', () => {
    const openSpy = jest.fn();
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');

    const treasury: IWorkspaceAlias = {
        address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        name: 'Treasury',
        network: null,
        updatedAt: 0,
    };
    const payroll: IWorkspaceAlias = {
        address: '0x1111111111111111111111111111111111111111',
        name: 'Payroll',
        network: Network.BASE_MAINNET,
        updatedAt: 0,
    };

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open: openSpy }),
        );
    });

    const imageSpies: jest.SpyInstance[] = [];

    afterEach(() => {
        useDialogContextSpy.mockReset();
        openSpy.mockClear();
        for (const spy of imageSpies.splice(0)) {
            spy.mockRestore();
        }
    });

    const createTestComponent = (aliases: IWorkspaceAlias[]) => {
        const workspace: IWorkspace = {
            id: 'demo',
            name: 'Demo',
            description: '',
            avatar: null,
            links: [],
            accounts: [],
            targets: [],
            aliases,
        };

        return (
            <GukModulesProvider>
                <WorkspaceAdminAddressBook workspace={workspace} />
            </GukModulesProvider>
        );
    };

    it('lists each name with its network and its short address, as the account rows do: no copy button', () => {
        render(createTestComponent([treasury, payroll]));

        expect(screen.getByText('Treasury')).toBeInTheDocument();
        expect(
            screen.getByText(addressUtils.truncateAddress(treasury.address)),
        ).toBeInTheDocument();
        expect(screen.queryByText(treasury.address)).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: /copy/i }),
        ).not.toBeInTheDocument();
        expect(screen.getByText(/addressBook.allNetworks/)).toBeInTheDocument();
        expect(screen.getByText('Payroll')).toBeInTheDocument();
        expect(
            screen.getByText(networkDefinitions[Network.BASE_MAINNET].name),
        ).toBeInTheDocument();
        expect(screen.getByText(/addressBook.localNote/)).toBeInTheDocument();
    });

    it("shows each entry's avatar, else its address pattern, and the icon of its network when bound to one", () => {
        // The avatar only mounts its image once the browser reports it as loaded, which jsdom never does.
        imageSpies.push(
            jest
                .spyOn(HTMLImageElement.prototype, 'complete', 'get')
                .mockReturnValue(true),
            jest
                .spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get')
                .mockReturnValue(1),
        );
        const cid = 'QmX4q3fu1QkSfdVFUAmSUWziCmnXtitp2TVKLbrFVBcPvv';
        render(
            createTestComponent([
                { ...treasury, avatar: `ipfs://${cid}` },
                payroll,
            ]),
        );

        const images = screen.getAllByRole('img');
        expect(
            images.some((image) => image.getAttribute('src')?.includes(cid)),
        ).toBe(true);
        // Payroll has no avatar: the pattern drawn from its address.
        expect(screen.getByAltText('Blockies avatar')).toBeInTheDocument();
        // Only Payroll is bound to a network.
        expect(
            screen.getAllByAltText(
                networkDefinitions[Network.BASE_MAINNET].name,
            ),
        ).toHaveLength(1);
    });

    it('filters by name or address, and says when nothing matches', async () => {
        render(createTestComponent([treasury, payroll]));
        const search = screen.getByRole('searchbox');

        await userEvent.type(search, 'pay');
        expect(screen.queryByText('Treasury')).not.toBeInTheDocument();
        expect(screen.getByText('Payroll')).toBeInTheDocument();

        await userEvent.clear(search);
        await userEvent.type(search, '0xd8da');
        expect(screen.getByText('Treasury')).toBeInTheDocument();
        expect(screen.queryByText('Payroll')).not.toBeInTheDocument();

        await userEvent.clear(search);
        await userEvent.type(search, 'nothing');
        expect(
            screen.getByText(/addressBook.noResults \(search=nothing\)/),
        ).toBeInTheDocument();
    });

    it('shows the empty state with an add button when there is no name', async () => {
        render(createTestComponent([]));

        expect(
            screen.getByText(/addressBook.empty.heading/),
        ).toBeInTheDocument();
        await userEvent.click(
            screen.getAllByRole('button', { name: /addressBook.add/ })[0],
        );
        expect(openSpy).toHaveBeenCalledWith(WorkspaceDialogId.ALIAS, {
            params: { workspaceId: 'demo', alias: undefined },
        });
    });

    it('says why a saved name breaks the rules', () => {
        render(
            createTestComponent([{ ...treasury, name: 'Official Treasury' }]),
        );

        expect(
            screen.getByText(/addressBook.nameError.confusing-word/),
        ).toBeInTheDocument();
    });

    it('shows the hidden characters of a saved name as codes, in the row and its actions button', () => {
        render(createTestComponent([{ ...treasury, name: 'Trea\u200Bsury' }]));

        expect(screen.getByText('Trea‹U+200B›sury')).toBeInTheDocument();
        expect(
            screen.getByRole('button', {
                name: /addressBook.actions.*Trea‹U\+200B›sury/,
            }),
        ).toBeInTheDocument();
    });

    it('shows a row for a name whose network the app no longer knows', () => {
        render(
            createTestComponent([
                { ...treasury, network: 'retired-network' as Network },
            ]),
        );

        expect(screen.getByText('Treasury')).toBeInTheDocument();
        expect(
            screen.getByText(/addressBook.unknownNetwork/),
        ).toBeInTheDocument();
    });

    it('opens the edit and remove dialogs of a name', async () => {
        render(createTestComponent([treasury]));

        await userEvent.click(
            screen.getByRole('button', { name: /addressBook.actions/ }),
        );
        await userEvent.click(
            screen.getByRole('menuitem', { name: /addressBook.edit/ }),
        );
        expect(openSpy).toHaveBeenCalledWith(WorkspaceDialogId.ALIAS, {
            params: { workspaceId: 'demo', alias: treasury },
        });

        await userEvent.click(
            screen.getByRole('button', { name: /addressBook.actions/ }),
        );
        await userEvent.click(
            screen.getByRole('menuitem', { name: /addressBook.remove/ }),
        );
        expect(openSpy).toHaveBeenCalledWith(WorkspaceDialogId.REMOVE_ALIAS, {
            params: { workspaceId: 'demo', alias: treasury },
        });
    });
});
