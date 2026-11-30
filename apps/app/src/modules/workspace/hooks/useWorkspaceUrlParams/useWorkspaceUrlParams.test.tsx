import { renderHook, waitFor } from '@testing-library/react';
import * as NextNavigation from 'next/navigation';
import { ReactQueryWrapper } from '@/shared/testUtils';
import { type IWorkspace, workspaceService } from '../../api/workspaceService';
import { useWorkspaceUrlParams } from './useWorkspaceUrlParams';

describe('useWorkspaceUrlParams hook', () => {
    const useParamsSpy = jest.spyOn(NextNavigation, 'useParams');
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');
    const ensureDefaultWorkspaceSpy = jest.spyOn(
        workspaceService,
        'ensureDefaultWorkspace',
    );

    const scope = 'ethereum-mainnet-0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';

    const mockSearchParams = (query: string) =>
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams(query) as unknown as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );

    beforeEach(() => {
        useParamsSpy.mockReturnValue({});
        mockSearchParams('');
        ensureDefaultWorkspaceSpy.mockResolvedValue({
            workspace: { id: 'default' } as IWorkspace,
            isCreated: false,
        });
    });

    afterEach(() => {
        useParamsSpy.mockReset();
        useSearchParamsSpy.mockReset();
        ensureDefaultWorkspaceSpy.mockReset();
    });

    it('returns the workspace and the scope of the URL', () => {
        mockSearchParams(`ws=abc&scope=${scope}`);

        const { result } = renderHook(() => useWorkspaceUrlParams(), {
            wrapper: ReactQueryWrapper,
        });

        expect(result.current).toEqual({
            ws: 'abc',
            scope,
            workspaceId: 'abc',
            isPathWorkspace: false,
        });
        expect(ensureDefaultWorkspaceSpy).not.toHaveBeenCalled();
    });

    it('resolves and carries the workspace on the path of a workspace page over the ws parameter', () => {
        useParamsSpy.mockReturnValue({ workspaceId: 'path' });
        mockSearchParams('ws=abc');

        const { result } = renderHook(() => useWorkspaceUrlParams(), {
            wrapper: ReactQueryWrapper,
        });

        expect(result.current).toEqual({
            ws: 'path',
            scope: undefined,
            workspaceId: 'path',
            isPathWorkspace: true,
        });
        expect(ensureDefaultWorkspaceSpy).not.toHaveBeenCalled();
    });

    it('resolves the default workspace when the URL names none', async () => {
        const { result } = renderHook(() => useWorkspaceUrlParams(), {
            wrapper: ReactQueryWrapper,
        });

        expect(result.current).toEqual({
            ws: undefined,
            scope: undefined,
            workspaceId: undefined,
            isPathWorkspace: false,
        });
        await waitFor(() =>
            expect(result.current.workspaceId).toEqual('default'),
        );
    });

    it('leaves the persistent registry alone for a demo workspace', () => {
        mockSearchParams('ws=aragon-demo');

        const { result } = renderHook(() => useWorkspaceUrlParams(), {
            wrapper: ReactQueryWrapper,
        });

        expect(result.current.workspaceId).toEqual('aragon-demo');
        expect(ensureDefaultWorkspaceSpy).not.toHaveBeenCalled();
    });
});
