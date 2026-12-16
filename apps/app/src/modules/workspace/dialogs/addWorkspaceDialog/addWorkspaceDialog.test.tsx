import { Dialog, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext, ReactQueryWrapper } from '@/shared/testUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { type IWorkspace, workspaceService } from '../../api/workspaceService';
import {
    AddWorkspaceDialog,
    type IAddWorkspaceDialogProps,
} from './addWorkspaceDialog';

describe('<AddWorkspaceDialog /> component', () => {
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');
    const createWorkspaceSpy = jest.spyOn(workspaceService, 'createWorkspace');
    const importWorkspaceSpy = jest.spyOn(workspaceService, 'importWorkspace');
    const closeMock = jest.fn();
    const pushMock = jest.fn();

    const buildWorkspace = (workspace?: Partial<IWorkspace>): IWorkspace => ({
        id: 'imported',
        name: 'Imported',
        description: '',
        avatar: null,
        links: [],
        accounts: [],
        targets: [],
        ...workspace,
    });

    // jsdom implements no `Blob.text`, which the browser reads the file with.
    const buildFile = (content: string) => {
        const file = new File([content], 'workspace.json', {
            type: 'application/json',
        });
        file.text = () => Promise.resolve(content);

        return file;
    };

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ close: closeMock }),
        );
        useRouterSpy.mockReturnValue({
            push: pushMock,
        } as unknown as AppRouterInstance);
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        useRouterSpy.mockReset();
        createWorkspaceSpy.mockReset();
        importWorkspaceSpy.mockReset();
        closeMock.mockReset();
        pushMock.mockReset();
        localStorage.clear();
    });

    const createTestComponent = (props?: Partial<IAddWorkspaceDialogProps>) => {
        const completeProps: IAddWorkspaceDialogProps = {
            location: { id: 'WORKSPACE_ADD_WORKSPACE' },
            ...props,
        };

        return (
            <ReactQueryWrapper>
                <GukModulesProvider>
                    <Dialog.Root open={true}>
                        <AddWorkspaceDialog {...completeProps} />
                    </Dialog.Root>
                </GukModulesProvider>
            </ReactQueryWrapper>
        );
    };

    const getEmptyOption = () =>
        screen.getByRole('radio', { name: /option\.empty\.label$/ });
    const getImportOption = () =>
        screen.getByRole('radio', { name: /option\.import\.label$/ });
    const getFileInput = () => screen.getByLabelText(/action\.upload$/);

    it('selects the empty workspace by default', () => {
        render(createTestComponent());

        expect(
            screen.getByText('app.workspace.addWorkspaceDialog.title'),
        ).toBeInTheDocument();
        expect(getEmptyOption()).toBeChecked();
        expect(getImportOption()).not.toBeChecked();
        expect(
            screen.getByRole('button', { name: /action\.create$/ }),
        ).toBeInTheDocument();
    });

    it('creates an empty workspace and opens its overview', async () => {
        createWorkspaceSpy.mockResolvedValue(
            buildWorkspace({ id: 'new-workspace', name: 'New workspace' }),
        );
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', { name: /action\.create$/ }),
        );

        expect(createWorkspaceSpy).toHaveBeenCalledWith({
            body: {
                name: 'New workspace',
                description: '',
                avatar: null,
                links: [],
                accounts: [],
                targets: [],
            },
        });
        await waitFor(() =>
            expect(pushMock).toHaveBeenCalledWith('/overview?ws=new-workspace'),
        );
        expect(closeMock).toHaveBeenCalledWith('WORKSPACE_ADD_WORKSPACE');
    });

    it('numbers the name of an empty workspace when "New workspace" is taken', async () => {
        // Stored through the raw registry import, as createWorkspace is mocked here.
        await workspaceService.importWorkspaceRegistry(
            JSON.stringify({
                a: buildWorkspace({ id: 'a', name: 'New workspace' }),
                b: buildWorkspace({ id: 'b', name: 'new workspace 2' }),
            }),
        );
        createWorkspaceSpy.mockResolvedValue(buildWorkspace());
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', { name: /action\.create$/ }),
        );

        expect(createWorkspaceSpy).toHaveBeenLastCalledWith({
            body: expect.objectContaining({ name: 'New workspace 3' }),
        });
    });

    it('shows an error and stays open when the workspace cannot be created', async () => {
        createWorkspaceSpy.mockRejectedValue(new Error('storage'));
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', { name: /action\.create$/ }),
        );

        expect(
            await screen.findByText(
                'app.workspace.addWorkspaceDialog.createError',
            ),
        ).toBeInTheDocument();
        expect(pushMock).not.toHaveBeenCalled();
        expect(closeMock).not.toHaveBeenCalled();
    });

    it('opens the file picker to import a workspace', async () => {
        render(createTestComponent());
        const clickSpy = jest.spyOn(getFileInput(), 'click');

        await userEvent.click(getImportOption());
        await userEvent.click(
            screen.getByRole('button', { name: /action\.upload$/ }),
        );

        expect(getImportOption()).toBeChecked();
        expect(getFileInput()).toHaveAttribute(
            'accept',
            'application/json,.json',
        );
        expect(clickSpy).toHaveBeenCalledTimes(1);
    });

    it('imports the selected file and opens the imported workspace', async () => {
        importWorkspaceSpy.mockResolvedValue(buildWorkspace());
        render(createTestComponent());

        await userEvent.click(getImportOption());
        await userEvent.upload(getFileInput(), buildFile('{"version":1}'));

        await waitFor(() =>
            expect(pushMock).toHaveBeenCalledWith('/overview?ws=imported'),
        );
        expect(importWorkspaceSpy).toHaveBeenCalledWith('{"version":1}');
        expect(closeMock).toHaveBeenCalledWith('WORKSPACE_ADD_WORKSPACE');
    });

    it('shows an error and stays open when the file is not a workspace export', async () => {
        importWorkspaceSpy.mockRejectedValue(new Error('invalid'));
        render(createTestComponent());

        await userEvent.click(getImportOption());
        await userEvent.upload(getFileInput(), buildFile('{'));

        expect(
            await screen.findByText(
                'app.workspace.addWorkspaceDialog.importError',
            ),
        ).toBeInTheDocument();
        expect(pushMock).not.toHaveBeenCalled();
        expect(closeMock).not.toHaveBeenCalled();
    });

    it('says to rename your workspace when you already have one of the name of the imported one', async () => {
        importWorkspaceSpy.mockRejectedValue(
            new AragonBackendServiceError('workspaceNameTaken', 'taken', 409),
        );
        render(createTestComponent());

        await userEvent.click(getImportOption());
        await userEvent.upload(getFileInput(), buildFile('{}'));

        expect(
            await screen.findByText(
                'app.workspace.addWorkspaceDialog.importNameTaken',
            ),
        ).toBeInTheDocument();
        expect(closeMock).not.toHaveBeenCalled();
    });

    it('refuses a file over the size limit before reading it, and shows an error', async () => {
        const file = buildFile('{}');
        Object.defineProperty(file, 'size', { value: 1_000_001 });
        const textSpy = jest.spyOn(file, 'text');
        render(createTestComponent());

        await userEvent.click(getImportOption());
        await userEvent.upload(getFileInput(), file);

        expect(
            await screen.findByText(
                'app.workspace.addWorkspaceDialog.importError',
            ),
        ).toBeInTheDocument();
        expect(textSpy).not.toHaveBeenCalled();
        expect(importWorkspaceSpy).not.toHaveBeenCalled();
        expect(closeMock).not.toHaveBeenCalled();
    });

    describe('analytics', () => {
        const trackSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');

        beforeEach(() => {
            trackSpy.mockClear().mockImplementation(() => undefined);
        });

        afterEach(() => {
            trackSpy.mockReset();
        });

        it('tracks an empty workspace created as new, with its ID as the target workspace', async () => {
            createWorkspaceSpy.mockResolvedValue(
                buildWorkspace({ id: 'new-workspace' }),
            );
            render(createTestComponent());

            await userEvent.click(
                screen.getByRole('button', { name: /action\.create$/ }),
            );
            await waitFor(() => expect(pushMock).toHaveBeenCalled());

            expect(trackSpy.mock.calls).toEqual([
                ['workspace_create_start', undefined],
                [
                    'workspace_create_success',
                    { mode: 'new' },
                    { targetWorkspaceId: 'new-workspace' },
                ],
            ]);
        });

        it('tracks an imported workspace as import, with its ID as the target workspace', async () => {
            importWorkspaceSpy.mockResolvedValue(buildWorkspace());
            render(createTestComponent());

            await userEvent.click(getImportOption());
            await userEvent.upload(getFileInput(), buildFile('{"version":1}'));
            await waitFor(() => expect(pushMock).toHaveBeenCalled());

            expect(trackSpy).toHaveBeenLastCalledWith(
                'workspace_create_success',
                { mode: 'import' },
                { targetWorkspaceId: 'imported' },
            );
            expect(trackSpy).toHaveBeenCalledTimes(2);
        });

        it('tracks no success when the workspace cannot be created', async () => {
            createWorkspaceSpy.mockRejectedValue(new Error('storage'));
            render(createTestComponent());

            await userEvent.click(
                screen.getByRole('button', { name: /action\.create$/ }),
            );
            await screen.findByText(
                'app.workspace.addWorkspaceDialog.createError',
            );

            expect(trackSpy).toHaveBeenCalledTimes(1);
        });
    });

    it('closes on cancel', async () => {
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', { name: /action\.cancel$/ }),
        );

        expect(closeMock).toHaveBeenCalledWith('WORKSPACE_ADD_WORKSPACE');
        expect(createWorkspaceSpy).not.toHaveBeenCalled();
    });
});
