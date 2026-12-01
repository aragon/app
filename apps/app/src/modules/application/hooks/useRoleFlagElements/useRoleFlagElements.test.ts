import { act, renderHook } from '@testing-library/react';
import * as NextNavigation from 'next/navigation';
import type { IRoleFlag } from '../../utils/roleFlagUtils';
import {
    roleFlagElementsThrottle,
    useRoleFlagElements,
} from './useRoleFlagElements';

describe('useRoleFlagElements', () => {
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');

    const generateFlag = (flag?: Partial<IRoleFlag>): IRoleFlag => ({
        id: 'flag-1',
        createdAt: '2026-11-30T12:00:00.000Z',
        url: 'https://app.aragon.org/dashboard',
        pathname: '/dashboard',
        cssPath: 'main > p',
        text: 'Hello',
        classList: [],
        viewportWidth: 1280,
        previewModes: {},
        currentRoles: { colour: [], text: [], spacing: [] },
        intendedRoles: { text: 'supporting' },
        note: '',
        ...flag,
    });

    beforeEach(() => {
        jest.useFakeTimers();
        usePathnameSpy.mockReturnValue('/dashboard');
    });

    afterEach(() => {
        jest.useRealTimers();
        usePathnameSpy.mockReset();
        document.body.innerHTML = '';
    });

    it('returns the flags of the current page whose element is found', () => {
        document.body.innerHTML = '<main><p>Hello</p></main>';
        const flag = generateFlag();
        const otherPage = generateFlag({ id: 'flag-2', pathname: '/members' });
        const missing = generateFlag({ id: 'flag-3', cssPath: 'aside > p' });

        const flags = [flag, otherPage, missing];

        const { result } = renderHook(() => useRoleFlagElements(flags));

        expect(result.current).toEqual([
            { flag, element: document.querySelector('main > p') },
        ]);
    });

    it('finds an element that appears later, once the page settles', async () => {
        document.body.innerHTML = '<main></main>';
        const flags = [generateFlag()];
        const { result } = renderHook(() => useRoleFlagElements(flags));
        expect(result.current).toEqual([]);

        await act(async () => {
            document.querySelector('main')?.append(
                Object.assign(document.createElement('p'), {
                    textContent: 'Hello',
                }),
            );
            // MutationObserver callbacks run as microtasks.
            await Promise.resolve();
        });
        expect(result.current).toEqual([]);

        act(() => jest.advanceTimersByTime(roleFlagElementsThrottle));
        expect(result.current).toHaveLength(1);
    });
});
