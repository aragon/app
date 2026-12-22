import { Dialog, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext } from '@/shared/testUtils';
import { workspaceService } from '../../api/workspaceService';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import { WorkspaceDeleteExportDialog } from './workspaceDeleteExportDialog';

describe('<WorkspaceDeleteExportDialog /> component', () => {
    const closeSpy = jest.fn();
    const openSpy = jest.fn();
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const exportWorkspaceSpy = jest.spyOn(workspaceService, 'exportWorkspace');
    const getWorkspaceSpy = jest.spyOn(workspaceService, 'getWorkspace');
    const clickSpy = jest
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => undefined);

    beforeAll(() => {
        URL.createObjectURL = jest.fn(() => 'blob:test');
        URL.revokeObjectURL = jest.fn();
    });

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ close: closeSpy, open: openSpy }),
        );
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        exportWorkspaceSpy.mockReset();
        getWorkspaceSpy.mockReset();
        clickSpy.mockClear();
        closeSpy.mockClear();
        openSpy.mockClear();
    });

    const createTestComponent = () => (
        <GukModulesProvider>
            <Dialog.Root open={true}>
                <WorkspaceDeleteExportDialog
                    location={{
                        id: WorkspaceDialogId.DELETE_EXPORT,
                        params: {
                            workspaceId: 'ws-1',
                            workspaceName: 'Meridian',
                        },
                    }}
                />
            </Dialog.Root>
        </GukModulesProvider>
    );

    const confirmParams = {
        params: { workspaceId: 'ws-1', workspaceName: 'Meridian' },
    };

    it('exports the workspace, then opens the confirmation', async () => {
        exportWorkspaceSpy.mockResolvedValue('{}');
        getWorkspaceSpy.mockResolvedValue({
            id: 'ws-1',
            name: 'Meridian',
            description: '',
            avatar: null,
            links: [],
            accounts: [],
            targets: [],
        });
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', {
                name: /workspaceDeleteExportDialog.action.export/,
            }),
        );

        await waitFor(() =>
            expect(openSpy).toHaveBeenCalledWith(
                WorkspaceDialogId.DELETE_CONFIRM,
                confirmParams,
            ),
        );
        expect(exportWorkspaceSpy).toHaveBeenCalledWith({
            urlParams: { id: 'ws-1' },
        });
        expect(clickSpy).toHaveBeenCalledTimes(1);
    });

    it('opens the confirmation without exporting on skip', async () => {
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', {
                name: /workspaceDeleteExportDialog.action.skip/,
            }),
        );

        expect(openSpy).toHaveBeenCalledWith(
            WorkspaceDialogId.DELETE_CONFIRM,
            confirmParams,
        );
        expect(exportWorkspaceSpy).not.toHaveBeenCalled();
    });

    it('stays on the dialog and says so when the export fails', async () => {
        exportWorkspaceSpy.mockRejectedValue(new Error('storage error'));
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', {
                name: /workspaceDeleteExportDialog.action.export/,
            }),
        );

        await screen.findByText(/workspaceDeleteExportDialog.error/);
        expect(openSpy).not.toHaveBeenCalled();
    });

    it('cancels the flow when closed', async () => {
        render(createTestComponent());

        // The close button of the header has no label; it is the first button of the dialog.
        await userEvent.click(screen.getAllByRole('button')[0]);

        expect(closeSpy).toHaveBeenCalled();
        expect(openSpy).not.toHaveBeenCalled();
    });
});
