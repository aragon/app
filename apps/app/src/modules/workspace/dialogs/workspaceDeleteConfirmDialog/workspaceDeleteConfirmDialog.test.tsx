import { DialogAlert, GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext, ReactQueryWrapper } from '@/shared/testUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import {
    type IWorkspace,
    workspaceService,
    workspaceServiceKeys,
    workspaceStorageKey,
} from '../../api/workspaceService';
import { WorkspaceDeleteConfirmDialog } from './workspaceDeleteConfirmDialog';

describe('<WorkspaceDeleteConfirmDialog /> component', () => {
    const closeSpy = jest.fn();
    const replaceSpy = jest.fn();
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');

    const createWorkspace = (name: string) =>
        workspaceService.createWorkspace({
            body: {
                name,
                description: '',
                avatar: null,
                links: [],
                accounts: [],
                targets: [],
            },
        });

    let workspace: IWorkspace;

    beforeEach(async () => {
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ close: closeSpy }),
        );
        useRouterSpy.mockReturnValue({
            replace: replaceSpy,
        } as unknown as AppRouterInstance);
        workspace = await createWorkspace('Meridian');
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        useRouterSpy.mockReset();
        closeSpy.mockClear();
        replaceSpy.mockClear();
        localStorage.clear();
    });

    let queryClient: QueryClient;

    const createTestComponent = () => {
        queryClient = new QueryClient();

        return (
            <ReactQueryWrapper client={queryClient}>
                <GukModulesProvider queryClient={queryClient}>
                    <DialogAlert.Root open={true}>
                        <WorkspaceDeleteConfirmDialog
                            location={{
                                id: 'WORKSPACE_DELETE_CONFIRM',
                                params: {
                                    workspaceId: workspace.id,
                                    workspaceName: workspace.name,
                                },
                            }}
                        />
                    </DialogAlert.Root>
                </GukModulesProvider>
            </ReactQueryWrapper>
        );
    };

    const clickDelete = () =>
        userEvent.click(
            screen.getByRole('button', {
                name: /workspaceDeleteConfirmDialog.action.delete/,
            }),
        );

    it('names the workspace in the title', () => {
        render(createTestComponent());

        expect(
            screen.getByText(
                /workspaceDeleteConfirmDialog.title \(name=Meridian\)/,
            ),
        ).toBeInTheDocument();
    });

    it('closes without deleting on cancel', async () => {
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', {
                name: /workspaceDeleteConfirmDialog.action.cancel/,
            }),
        );

        expect(closeSpy).toHaveBeenCalled();
        expect(replaceSpy).not.toHaveBeenCalled();
        expect(
            JSON.parse(localStorage.getItem(workspaceStorageKey)!),
        ).toHaveProperty(workspace.id);
    });

    it('deletes the workspace, tracks it and opens the first one left', async () => {
        const trackSpy = jest
            .spyOn(plausibleAnalyticsUtils, 'track')
            .mockImplementation(() => undefined);
        const other = await createWorkspace('Atlas');
        render(createTestComponent());

        await clickDelete();

        await waitFor(() => expect(replaceSpy).toHaveBeenCalledTimes(1));
        expect(replaceSpy).toHaveBeenCalledWith(`/overview?ws=${other.id}`);
        expect(closeSpy).toHaveBeenCalled();
        expect(trackSpy).toHaveBeenCalledWith('workspace_delete');
        trackSpy.mockRestore();
        expect(
            JSON.parse(localStorage.getItem(workspaceStorageKey)!),
        ).not.toHaveProperty(workspace.id);
    });

    it('marks the cached query of the deleted workspace stale without refetching it', async () => {
        render(createTestComponent());
        const workspaceKey = workspaceServiceKeys.workspace({
            urlParams: { id: workspace.id },
        });
        queryClient.setQueryData(workspaceKey, workspace);
        const fetchSpy = jest.spyOn(workspaceService, 'getWorkspace');
        // The page reading the workspace is still mounted while the dialog runs.
        const unsubscribe = new QueryObserver(queryClient, {
            queryKey: workspaceKey,
            queryFn: () =>
                workspaceService.getWorkspace({
                    urlParams: { id: workspace.id },
                }),
            staleTime: Number.POSITIVE_INFINITY,
        }).subscribe(() => undefined);

        await clickDelete();

        await waitFor(() => expect(replaceSpy).toHaveBeenCalled());
        expect(queryClient.getQueryState(workspaceKey)?.isInvalidated).toBe(
            true,
        );
        expect(queryClient.getQueryData(workspaceKey)).toEqual(workspace);
        expect(fetchSpy).not.toHaveBeenCalled();
        unsubscribe();
        fetchSpy.mockRestore();
    });

    it('opens the workspace entry route when none is left', async () => {
        render(createTestComponent());

        await clickDelete();

        await waitFor(() =>
            expect(replaceSpy).toHaveBeenCalledWith('/workspace'),
        );
    });

    it('keeps the workspace and the dialog open, and says so, when the deletion fails', async () => {
        const trackSpy = jest
            .spyOn(plausibleAnalyticsUtils, 'track')
            .mockImplementation(() => undefined);
        jest.spyOn(workspaceService, 'deleteWorkspace').mockRejectedValueOnce(
            new Error('storage error'),
        );
        render(createTestComponent());

        await clickDelete();

        await screen.findByText(/workspaceDeleteConfirmDialog.error/);
        expect(closeSpy).not.toHaveBeenCalled();
        expect(replaceSpy).not.toHaveBeenCalled();
        expect(trackSpy).not.toHaveBeenCalled();
        trackSpy.mockRestore();
        expect(
            JSON.parse(localStorage.getItem(workspaceStorageKey)!),
        ).toHaveProperty(workspace.id);
    });
});
