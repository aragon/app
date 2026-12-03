import { QueryClient } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import * as NextNavigation from 'next/navigation';
import type { ReactNode } from 'react';
import { ReactQueryWrapper } from '@/shared/testUtils';
import { type IWorkspace, WorkspaceRegistryScope } from '../../domain';
import { workspaceService } from '../../workspaceService';
import { workspaceServiceKeys } from '../../workspaceServiceKeys';
import { useWorkspaceList } from './useWorkspaceList';

describe('useWorkspaceList query', () => {
    const useParamsSpy = jest.spyOn(NextNavigation, 'useParams');
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');
    const getWorkspaceListSpy = jest.spyOn(
        workspaceService,
        'getWorkspaceList',
    );

    const buildWorkspace = (id: string) => ({ id }) as IWorkspace;

    const mockSearchParams = (query: string) =>
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams(query) as unknown as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );

    const renderWithClient = (client: QueryClient) =>
        renderHook(() => useWorkspaceList(), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <ReactQueryWrapper client={client}>
                    {children}
                </ReactQueryWrapper>
            ),
        });

    beforeEach(() => {
        mockSearchParams('');
    });

    afterEach(() => {
        useParamsSpy.mockReset();
        useSearchParamsSpy.mockReset();
        getWorkspaceListSpy.mockReset();
    });

    it('lists the persistent registry outside a demo workspace', async () => {
        const workspaces = [buildWorkspace('mine')];
        useParamsSpy.mockReturnValue({ workspaceId: 'mine' });
        getWorkspaceListSpy.mockResolvedValue(workspaces);

        const { result } = renderWithClient(new QueryClient());

        await waitFor(() => expect(result.current.data).toEqual(workspaces));
        expect(getWorkspaceListSpy).toHaveBeenCalledWith(
            WorkspaceRegistryScope.PERSISTENT,
        );
    });

    it('lists the demo registry on the path of a demo workspace page', async () => {
        useParamsSpy.mockReturnValue({ workspaceId: 'aragon-demo' });
        getWorkspaceListSpy.mockResolvedValue([buildWorkspace('aragon-demo')]);

        const { result } = renderWithClient(new QueryClient());

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(getWorkspaceListSpy).toHaveBeenCalledWith(
            WorkspaceRegistryScope.DEMO,
        );
    });

    it('lists the demo registry when ws names a demo workspace', async () => {
        useParamsSpy.mockReturnValue({});
        mockSearchParams('ws=aragon-demo');
        getWorkspaceListSpy.mockResolvedValue([buildWorkspace('aragon-demo')]);

        const { result } = renderWithClient(new QueryClient());

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(getWorkspaceListSpy).toHaveBeenCalledWith(
            WorkspaceRegistryScope.DEMO,
        );
    });

    it('reads the workspace on the path of a workspace page over ws', async () => {
        useParamsSpy.mockReturnValue({ workspaceId: 'mine' });
        mockSearchParams('ws=aragon-demo');
        getWorkspaceListSpy.mockResolvedValue([buildWorkspace('mine')]);

        const { result } = renderWithClient(new QueryClient());

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(getWorkspaceListSpy).toHaveBeenCalledWith(
            WorkspaceRegistryScope.PERSISTENT,
        );
    });

    it('never answers with a cached demo list once the demo is left', async () => {
        const client = new QueryClient({
            defaultOptions: { queries: { staleTime: 60_000 } },
        });
        client.setQueryData(
            workspaceServiceKeys.workspaceList(WorkspaceRegistryScope.DEMO),
            [buildWorkspace('aragon-demo')],
        );
        const workspaces = [buildWorkspace('mine')];
        useParamsSpy.mockReturnValue({});
        getWorkspaceListSpy.mockResolvedValue(workspaces);

        const { result } = renderWithClient(client);

        expect(result.current.data).toBeUndefined();
        await waitFor(() => expect(result.current.data).toEqual(workspaces));
    });
});
