import { QueryClient } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ReactQueryWrapper } from '@/shared/testUtils';
import { workspaceOnboardingUtils } from '../../../../utils/workspaceOnboardingUtils';
import type { IWorkspace } from '../../domain';
import { workspaceService } from '../../workspaceService';
import type { IDefaultWorkspaceParams } from '../../workspaceService.api';
import { workspaceServiceKeys } from '../../workspaceServiceKeys';
import { useDefaultWorkspace } from './useDefaultWorkspace';

describe('useDefaultWorkspace query', () => {
    const ensureDefaultWorkspaceSpy = jest.spyOn(
        workspaceService,
        'ensureDefaultWorkspace',
    );

    const workspace = { id: 'default' } as IWorkspace;

    const renderWithClient = (
        client: QueryClient,
        params?: IDefaultWorkspaceParams,
    ) =>
        renderHook(() => useDefaultWorkspace(params), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <ReactQueryWrapper client={client}>
                    {children}
                </ReactQueryWrapper>
            ),
        });

    afterEach(() => {
        ensureDefaultWorkspaceSpy.mockReset();
        localStorage.clear();
    });

    it('returns the stored default workspace, leaving the onboarding alone', async () => {
        ensureDefaultWorkspaceSpy.mockResolvedValue({
            workspace,
            isCreated: false,
        });
        const client = new QueryClient();
        const invalidateQueriesSpy = jest.spyOn(client, 'invalidateQueries');

        const { result } = renderWithClient(client);

        await waitFor(() => expect(result.current.data).toEqual(workspace));
        expect(workspaceOnboardingUtils.isOnboardingPending()).toBe(false);
        expect(invalidateQueriesSpy).not.toHaveBeenCalled();
    });

    it('owes Getting started and refreshes the lists when it creates the default workspace for the entry route', async () => {
        ensureDefaultWorkspaceSpy.mockResolvedValue({
            workspace,
            isCreated: true,
        });
        const client = new QueryClient();
        const invalidateQueriesSpy = jest.spyOn(client, 'invalidateQueries');

        const { result } = renderWithClient(client, { marksOnboarding: true });

        await waitFor(() => expect(result.current.data).toEqual(workspace));
        expect(workspaceOnboardingUtils.isOnboardingPending()).toBe(true);
        expect(invalidateQueriesSpy).toHaveBeenCalledWith({
            queryKey: workspaceServiceKeys.workspaceList(),
        });
    });

    it('refreshes the lists but leaves the onboarding alone when another reader creates the default workspace', async () => {
        ensureDefaultWorkspaceSpy.mockResolvedValue({
            workspace,
            isCreated: true,
        });
        const client = new QueryClient();
        const invalidateQueriesSpy = jest.spyOn(client, 'invalidateQueries');

        const { result } = renderWithClient(client);

        await waitFor(() => expect(result.current.data).toEqual(workspace));
        expect(workspaceOnboardingUtils.isOnboardingPending()).toBe(false);
        expect(invalidateQueriesSpy).toHaveBeenCalledWith({
            queryKey: workspaceServiceKeys.workspaceList(),
        });
    });

    it('ensures the default workspace once for concurrent readers', async () => {
        ensureDefaultWorkspaceSpy.mockResolvedValue({
            workspace,
            isCreated: true,
        });
        const client = new QueryClient();

        const first = renderWithClient(client);
        const second = renderWithClient(client);

        await waitFor(() =>
            expect(first.result.current.data).toEqual(workspace),
        );
        await waitFor(() =>
            expect(second.result.current.data).toEqual(workspace),
        );
        expect(ensureDefaultWorkspaceSpy).toHaveBeenCalledTimes(1);
    });
});
