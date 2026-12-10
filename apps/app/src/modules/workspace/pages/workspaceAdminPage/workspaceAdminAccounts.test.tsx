import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type IDao, Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { generateDialogContext, ReactQueryWrapper } from '@/shared/testUtils';
import { AddressBookWrapper } from '@/shared/testUtils/addressBookTestUtils';
import { workspaceQueryService } from '../../api/workspaceQueryService';
import {
    type IWorkspace,
    WorkspaceAccountType,
    workspaceService,
} from '../../api/workspaceService';
import { WorkspaceAccountAvatar } from '../../components/workspaceAccountAvatar';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import * as useWorkspaceAddAccountsDialogModule from '../../hooks/useWorkspaceAddAccountsDialog';
import * as useWorkspaceDaosModule from '../../hooks/useWorkspaceDaos';
import {
    type IWorkspaceAdminAccountsProps,
    WorkspaceAdminAccounts,
} from './workspaceAdminAccounts';

jest.mock('../../components/workspaceAccountAvatar', () => ({
    WorkspaceAccountAvatar: jest.fn(() => null),
}));

describe('<WorkspaceAdminAccounts /> component', () => {
    const daoAddress = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const safeAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';

    const getAccountsSpy = jest.spyOn(workspaceQueryService, 'getAccounts');
    const useWorkspaceDaosSpy = jest.spyOn(
        useWorkspaceDaosModule,
        'useWorkspaceDaos',
    );
    const removeWorkspaceAccountSpy = jest.spyOn(
        workspaceService,
        'removeWorkspaceAccount',
    );

    const workspace: IWorkspace = {
        id: 'demo',
        name: 'Demo',
        description: '',
        avatar: null,
        links: [],
        accounts: [
            {
                id: `${Network.ETHEREUM_SEPOLIA}-${daoAddress}`,
                type: WorkspaceAccountType.DAO,
                address: daoAddress,
                network: Network.ETHEREUM_SEPOLIA,
            },
            {
                id: `${Network.ETHEREUM_SEPOLIA}-${safeAddress}`,
                type: WorkspaceAccountType.SAFE,
                address: safeAddress,
                network: Network.ETHEREUM_SEPOLIA,
            },
        ],
        targets: [],
    };

    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        getAccountsSpy.mockResolvedValue([]);
        removeWorkspaceAccountSpy.mockResolvedValue(workspace);
        useWorkspaceDaosSpy.mockReturnValue({ daos: {}, isPending: false });
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        getAccountsSpy.mockReset();
        removeWorkspaceAccountSpy.mockReset();
        useWorkspaceDaosSpy.mockReset();
    });

    const getMenuButtons = () =>
        screen.getAllByRole('button', {
            name: 'app.workspace.workspaceAccountItem.menu',
        });

    const createTestComponent = (
        props?: Partial<IWorkspaceAdminAccountsProps>,
    ) => (
        <ReactQueryWrapper>
            <GukModulesProvider>
                <WorkspaceAdminAccounts workspace={workspace} {...props} />
            </GukModulesProvider>
        </ReactQueryWrapper>
    );

    it('displays one row per account of the workspace, named by the address book', () => {
        render(
            <AddressBookWrapper names={{ [safeAddress]: 'Treasury Safe' }}>
                {createTestComponent()}
            </AddressBookWrapper>,
        );

        expect(screen.getByText('Treasury Safe')).toBeInTheDocument();
        expect(getMenuButtons()).toHaveLength(2);
    });

    it('opens the add accounts dialog for the workspace', async () => {
        const openAddAccounts = jest.fn();
        jest.spyOn(
            useWorkspaceAddAccountsDialogModule,
            'useWorkspaceAddAccountsDialog',
        ).mockReturnValue(openAddAccounts);
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', {
                name: /workspaceAdminPage.accounts.add/,
            }),
        );

        expect(
            useWorkspaceAddAccountsDialogModule.useWorkspaceAddAccountsDialog,
        ).toHaveBeenCalledWith('demo');
        expect(openAddAccounts).toHaveBeenCalled();
    });

    it('displays an empty state for a workspace without accounts', () => {
        render(
            createTestComponent({ workspace: { ...workspace, accounts: [] } }),
        );

        expect(
            screen.getByText(
                'app.workspace.workspaceAdminPage.accounts.empty.heading',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                'app.workspace.workspaceAdminPage.accounts.empty.description',
            ),
        ).toBeInTheDocument();
    });

    it('removes an account from the workspace', async () => {
        render(createTestComponent());

        await userEvent.click(getMenuButtons()[1]);
        await userEvent.click(
            await screen.findByRole('menuitem', {
                name: 'app.workspace.workspaceAccountItem.remove',
            }),
        );

        await waitFor(() =>
            expect(removeWorkspaceAccountSpy).toHaveBeenCalledWith({
                urlParams: { id: 'demo' },
                body: { accountId: workspace.accounts[1].id },
            }),
        );
    });

    it('opens the name dialog for the address and network of an account', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        render(createTestComponent());

        await userEvent.click(getMenuButtons()[1]);
        await userEvent.click(
            await screen.findByRole('menuitem', {
                name: 'app.workspace.workspaceAccountItem.editName',
            }),
        );

        expect(open).toHaveBeenCalledWith(WorkspaceDialogId.ALIAS, {
            params: {
                workspaceId: 'demo',
                address: safeAddress,
                chainId: networkDefinitions[Network.ETHEREUM_SEPOLIA].id,
            },
        });
    });

    it('displays the avatar of each DAO account, read from the DAO', () => {
        const daoAccount = workspace.accounts[0];
        useWorkspaceDaosSpy.mockReturnValue({
            daos: { [daoAccount.id]: { avatar: 'ipfs://dao-avatar' } as IDao },
            isPending: false,
        });
        render(createTestComponent());

        expect(useWorkspaceDaosSpy).toHaveBeenCalledWith(workspace.accounts);
        // The DAOs carry the names too, so no accounts lookup is needed.
        expect(getAccountsSpy).not.toHaveBeenCalled();
        expect(WorkspaceAccountAvatar).toHaveBeenCalledWith(
            expect.objectContaining({ avatar: 'ipfs://dao-avatar' }),
            undefined,
        );
    });

    it('shows an error when the account cannot be removed', async () => {
        removeWorkspaceAccountSpy.mockRejectedValue(new Error('storage'));
        render(createTestComponent());

        await userEvent.click(getMenuButtons()[0]);
        await userEvent.click(
            await screen.findByRole('menuitem', {
                name: 'app.workspace.workspaceAccountItem.remove',
            }),
        );

        expect(
            await screen.findByText(
                'app.workspace.workspaceAdminPage.accounts.removeError',
            ),
        ).toBeInTheDocument();
    });
});
