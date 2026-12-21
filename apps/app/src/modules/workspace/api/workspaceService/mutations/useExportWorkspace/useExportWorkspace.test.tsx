import { renderHook, waitFor } from '@testing-library/react';
import { ReactQueryWrapper } from '@/shared/testUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { workspaceService } from '../../workspaceService';
import { useExportWorkspace } from './useExportWorkspace';

describe('useExportWorkspace mutation', () => {
    const exportWorkspaceSpy = jest.spyOn(workspaceService, 'exportWorkspace');
    const getWorkspaceSpy = jest.spyOn(workspaceService, 'getWorkspace');
    const clickSpy = jest
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => undefined);
    const trackSpy = jest
        .spyOn(plausibleAnalyticsUtils, 'track')
        .mockImplementation(() => undefined);

    beforeAll(() => {
        URL.createObjectURL = jest.fn(() => 'blob:test');
        URL.revokeObjectURL = jest.fn();
    });

    afterEach(() => {
        exportWorkspaceSpy.mockReset();
        getWorkspaceSpy.mockReset();
        clickSpy.mockClear();
        trackSpy.mockClear();
    });

    const workspace = {
        id: 'ws-1',
        name: 'Meridian Ecosystem',
        description: '',
        avatar: null,
        links: [],
        accounts: [],
        targets: [],
    };

    it('downloads the export as a file named after the workspace and tracks it', async () => {
        exportWorkspaceSpy.mockResolvedValue('{}');
        getWorkspaceSpy.mockResolvedValue(workspace);
        let download: string | undefined;
        clickSpy.mockImplementationOnce(function (this: HTMLAnchorElement) {
            download = this.download;
        });
        const { result } = renderHook(() => useExportWorkspace(), {
            wrapper: ReactQueryWrapper,
        });

        result.current.mutate({ urlParams: { id: 'ws-1' } });

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(download).toEqual('aragon-workspace-Meridian Ecosystem.json');
        expect(trackSpy).toHaveBeenCalledWith('workspace_export');
    });

    it('replaces the characters a file name cannot hold', async () => {
        exportWorkspaceSpy.mockResolvedValue('{}');
        getWorkspaceSpy.mockResolvedValue({ ...workspace, name: 'A/B: "C"' });
        let download: string | undefined;
        clickSpy.mockImplementationOnce(function (this: HTMLAnchorElement) {
            download = this.download;
        });
        const { result } = renderHook(() => useExportWorkspace(), {
            wrapper: ReactQueryWrapper,
        });

        result.current.mutate({ urlParams: { id: 'ws-1' } });

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(download).toEqual('aragon-workspace-A-B- -C-.json');
    });

    it('fails without downloading or tracking when the workspace cannot be read', async () => {
        exportWorkspaceSpy.mockRejectedValue(new Error('not found'));
        const { result } = renderHook(() => useExportWorkspace(), {
            wrapper: ReactQueryWrapper,
        });

        result.current.mutate({ urlParams: { id: 'ws-1' } });

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(clickSpy).not.toHaveBeenCalled();
        expect(trackSpy).not.toHaveBeenCalled();
    });
});
