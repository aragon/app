import { DialogAlert, GukModulesProvider } from '@aragon/gov-ui-kit';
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
import { WorkspaceRemoveAliasDialog } from './workspaceRemoveAliasDialog';

describe('<WorkspaceRemoveAliasDialog /> component', () => {
    const closeSpy = jest.fn();
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');

    let workspace: IWorkspace;
    let alias: IWorkspaceAlias;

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
        const saved = await workspaceService.upsertWorkspaceAlias({
            urlParams: { id: workspace.id },
            body: {
                address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
                name: 'Treasury',
                network: null,
            },
        });
        alias = saved.aliases![0];
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        closeSpy.mockClear();
        localStorage.clear();
    });

    const createTestComponent = () => {
        // One client for both providers: the kit provider otherwise serves its own, shared by every test.
        const queryClient = new QueryClient();

        return (
            <ReactQueryWrapper client={queryClient}>
                <GukModulesProvider queryClient={queryClient}>
                    <DialogAlert.Root open={true}>
                        <WorkspaceRemoveAliasDialog
                            location={{
                                id: 'WORKSPACE_REMOVE_ALIAS',
                                params: { workspaceId: workspace.id, alias },
                            }}
                        />
                    </DialogAlert.Root>
                </GukModulesProvider>
            </ReactQueryWrapper>
        );
    };

    it('asks to confirm, then removes the name and closes', async () => {
        render(createTestComponent());

        expect(
            screen.getByText(
                /workspaceRemoveAliasDialog.title \(name=Treasury\)/,
            ),
        ).toBeInTheDocument();
        await userEvent.click(
            screen.getByRole('button', {
                name: /workspaceRemoveAliasDialog.action.remove/,
            }),
        );

        await waitFor(() => expect(closeSpy).toHaveBeenCalled());
        const stored = await workspaceService.getWorkspace({
            urlParams: { id: workspace.id },
        });
        expect(stored?.aliases).toEqual([]);
    });

    it('stays open and says so when the removal fails', async () => {
        jest.spyOn(
            workspaceService,
            'removeWorkspaceAlias',
        ).mockRejectedValueOnce(new Error('storage error'));
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', {
                name: /workspaceRemoveAliasDialog.action.remove/,
            }),
        );

        expect(
            await screen.findByText(/workspaceRemoveAliasDialog.error/),
        ).toBeInTheDocument();
        expect(closeSpy).not.toHaveBeenCalled();
    });
});
