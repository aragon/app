import { GukModulesProvider } from '@aragon/gov-ui-kit';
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

    afterEach(() => {
        useDialogContextSpy.mockReset();
        openSpy.mockClear();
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

    it('lists each name with its full address and its network', () => {
        render(createTestComponent([treasury, payroll]));

        expect(screen.getByText('Treasury')).toBeInTheDocument();
        expect(screen.getByText(treasury.address)).toBeInTheDocument();
        expect(screen.getByText(/addressBook.allNetworks/)).toBeInTheDocument();
        expect(screen.getByText('Payroll')).toBeInTheDocument();
        expect(
            screen.getByText(networkDefinitions[Network.BASE_MAINNET].name),
        ).toBeInTheDocument();
        expect(screen.getByText(/addressBook.localNote/)).toBeInTheDocument();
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
