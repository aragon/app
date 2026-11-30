import { addressUtils, Dialog, GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext, ReactQueryWrapper } from '@/shared/testUtils';
import {
    type IWorkspace,
    type IWorkspaceAlias,
    workspaceService,
} from '../../api/workspaceService';
import {
    type IWorkspaceAliasDialogProps,
    WorkspaceAliasDialog,
} from './workspaceAliasDialog';

describe('<WorkspaceAliasDialog /> component', () => {
    const closeSpy = jest.fn();
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');

    const treasury = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
    const other = '0x1111111111111111111111111111111111111111';

    let workspace: IWorkspace;

    beforeEach(async () => {
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ close: closeSpy }),
        );
        workspace = await workspaceService.createWorkspace({
            body: {
                name: 'Demo',
                description: '',
                avatar: null,
                links: [],
                accounts: [],
                targets: [],
            },
        });
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        closeSpy.mockClear();
        localStorage.clear();
    });

    const saveAlias = (address: string, name: string) =>
        workspaceService.upsertWorkspaceAlias({
            urlParams: { id: workspace.id },
            body: { address, name, network: null },
        });

    const createTestComponent = (alias?: IWorkspaceAlias) => {
        const completeProps: IWorkspaceAliasDialogProps = {
            location: {
                id: 'WORKSPACE_ALIAS',
                params: { workspaceId: workspace.id, alias },
            },
        };

        // One client for both providers: the kit provider otherwise serves its own, shared by every test.
        const queryClient = new QueryClient();

        return (
            <ReactQueryWrapper client={queryClient}>
                <GukModulesProvider queryClient={queryClient}>
                    <Dialog.Root open={true}>
                        <WorkspaceAliasDialog {...completeProps} />
                    </Dialog.Root>
                </GukModulesProvider>
            </ReactQueryWrapper>
        );
    };

    const getAddressInput = () =>
        screen.findByRole('textbox', { name: /workspaceAliasDialog.address/ });
    const getNameInput = () =>
        screen.getByRole('textbox', { name: /workspaceAliasDialog.name/ });
    const getSaveButton = () =>
        screen.getByRole('button', {
            name: /workspaceAliasDialog.action.save/,
        });

    const readAliases = async () =>
        (
            await workspaceService.getWorkspace({
                urlParams: { id: workspace.id },
            })
        )?.aliases;

    it('saves a name for all networks by default and closes', async () => {
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), treasury);
        await userEvent.type(getNameInput(), 'Treasury');
        await userEvent.click(getSaveButton());

        await waitFor(() => expect(closeSpy).toHaveBeenCalled());
        expect(await readAliases()).toEqual([
            expect.objectContaining({
                address: treasury,
                name: 'Treasury',
                network: null,
            }),
        ]);
    });

    it('shows the errors of the name and the address, and disables Save', async () => {
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), '0x123');
        await userEvent.type(getNameInput(), 'Vault 0x123456');

        expect(
            await screen.findByText(/workspaceAliasDialog.error.address/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/workspaceAliasDialog.error.looks-like-address/),
        ).toBeInTheDocument();
        expect(getSaveButton()).toBeDisabled();
    });

    it('refuses an address already named on the network', async () => {
        await saveAlias(treasury, 'Treasury');
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), treasury);

        expect(
            await screen.findByText(/workspaceAliasDialog.error.named/),
        ).toBeInTheDocument();
    });

    it('warns, and keeps Save on, for a name used on another address', async () => {
        await saveAlias(other, 'Treasury');
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), treasury);
        await userEvent.type(getNameInput(), 'treasury');

        expect(
            await screen.findByText(/workspaceAliasDialog.warning.sameName/),
        ).toBeInTheDocument();
        expect(getSaveButton()).toBeEnabled();
    });

    it('warns with both full addresses for an address that starts and ends like a named one', async () => {
        const lookAlike = '0xd8dA000000000000000000000000000000006045';
        await saveAlias(treasury, 'Treasury');
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), lookAlike);

        expect(
            await screen.findByText(/workspaceAliasDialog.warning.lookAlike/),
        ).toBeInTheDocument();
        expect(screen.getByText(treasury)).toBeInTheDocument();
        expect(
            screen.getByText(addressUtils.getChecksum(lookAlike)),
        ).toBeInTheDocument();
        expect(getSaveButton()).toBeEnabled();
    });

    it('edits a saved name without changing its address or network, and shows why a stored name is not valid', async () => {
        const alias: IWorkspaceAlias = {
            address: treasury,
            name: 'Official Treasury',
            network: null,
            updatedAt: 0,
        };
        render(createTestComponent(alias));

        expect(await getAddressInput()).toBeDisabled();
        expect(
            screen.getByRole('button', {
                name: /workspaceAliasDialog.network/,
            }),
        ).toBeDisabled();
        expect(
            await screen.findByText(
                /workspaceAliasDialog.error.confusing-word/,
            ),
        ).toBeInTheDocument();
    });

    it('keeps the form and says so when the save fails', async () => {
        jest.spyOn(
            workspaceService,
            'upsertWorkspaceAlias',
        ).mockRejectedValueOnce(new Error('storage full'));
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), treasury);
        await userEvent.type(getNameInput(), 'Treasury');
        await userEvent.click(getSaveButton());

        expect(
            await screen.findByText(/workspaceAliasDialog.error.save/),
        ).toBeInTheDocument();
        expect(getNameInput()).toHaveValue('Treasury');
        expect(closeSpy).not.toHaveBeenCalled();
    });
});
