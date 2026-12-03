import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
    CurrentWorkspaceIdContext,
    useCurrentWorkspaceId,
} from './useCurrentWorkspaceId';

describe('useCurrentWorkspaceId hook', () => {
    it('returns the ID of the workspace the gate provides', () => {
        const { result } = renderHook(() => useCurrentWorkspaceId(), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <CurrentWorkspaceIdContext.Provider value="workspace-id">
                    {children}
                </CurrentWorkspaceIdContext.Provider>
            ),
        });

        expect(result.current).toEqual('workspace-id');
    });

    it('throws outside the gate', () => {
        const consoleErrorSpy = jest
            .spyOn(console, 'error')
            .mockImplementation(() => undefined);

        expect(() => renderHook(() => useCurrentWorkspaceId())).toThrow(
            /must be used under WorkspaceGate/,
        );

        consoleErrorSpy.mockRestore();
    });
});
