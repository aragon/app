import { renderHook } from '@testing-library/react';
import * as NextNavigation from 'next/navigation';
import {
    useWizardReturnTo,
    useWizardReturnToQuery,
    wizardReturnToParam,
} from './useWizardReturnTo';

describe('useWizardReturnTo hook', () => {
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');

    const mockSearchParams = (query: string) =>
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams(query) as unknown as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );

    afterEach(() => {
        useSearchParamsSpy.mockReset();
    });

    it('returns the path the wizard was opened from, query included', () => {
        mockSearchParams(
            new URLSearchParams({
                [wizardReturnToParam]: '/proposals?ws=abc&proposals=active',
            }).toString(),
        );

        const { result } = renderHook(() => useWizardReturnTo());

        expect(result.current).toEqual('/proposals?ws=abc&proposals=active');
    });

    it('returns undefined when the URL names no path', () => {
        mockSearchParams('');

        const { result } = renderHook(() => useWizardReturnTo());

        expect(result.current).toBeUndefined();
    });

    it.each([
        'https://example.com/proposals',
        '//example.com/proposals',
        '/\\example.com',
        'proposals',
    ])('returns undefined for the path %s outside the app', (path) => {
        mockSearchParams(
            new URLSearchParams({ [wizardReturnToParam]: path }).toString(),
        );

        const { result } = renderHook(() => useWizardReturnTo());

        expect(result.current).toBeUndefined();
    });
});

describe('useWizardReturnToQuery hook', () => {
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');

    beforeEach(() => {
        usePathnameSpy.mockReturnValue('/proposals');
    });

    afterEach(() => {
        usePathnameSpy.mockReset();
        useSearchParamsSpy.mockReset();
    });

    it.each([
        {
            query: 'ws=abc&proposals=active',
            returnTo: '/proposals?ws=abc&proposals=active',
        },
        { query: '', returnTo: '/proposals' },
    ])(
        'returns the current page, query included, for the query "$query"',
        ({ query, returnTo }) => {
            useSearchParamsSpy.mockReturnValue(
                new URLSearchParams(query) as unknown as ReturnType<
                    typeof NextNavigation.useSearchParams
                >,
            );

            const { result } = renderHook(() => useWizardReturnToQuery());

            expect(result.current).toEqual({ [wizardReturnToParam]: returnTo });
        },
    );
});
