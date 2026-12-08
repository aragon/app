import { renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { useTrackShown } from './useTrackShown';

describe('useTrackShown hook', () => {
    const trackSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');

    beforeEach(() => {
        trackSpy.mockImplementation(() => undefined);
    });

    afterEach(() => {
        trackSpy.mockReset();
    });

    it('tracks the event once per showing, also in strict mode and on new props', () => {
        const { rerender } = renderHook(
            ({ count }) =>
                useTrackShown('account_add_start', {
                    method: 'create',
                    count,
                }),
            { initialProps: { count: 1 }, wrapper: StrictMode },
        );
        rerender({ count: 2 });

        expect(trackSpy).toHaveBeenCalledTimes(1);
        expect(trackSpy).toHaveBeenCalledWith('account_add_start', {
            method: 'create',
            count: 1,
        });
    });

    it('tracks again on a new showing', () => {
        const { unmount } = renderHook(() =>
            useTrackShown('workspace_create_start'),
        );
        unmount();
        renderHook(() => useTrackShown('workspace_create_start'));

        expect(trackSpy).toHaveBeenCalledTimes(2);
        expect(trackSpy).toHaveBeenCalledWith(
            'workspace_create_start',
            undefined,
        );
    });
});
