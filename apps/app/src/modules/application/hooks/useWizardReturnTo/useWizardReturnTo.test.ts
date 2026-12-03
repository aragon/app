import { renderHook } from '@testing-library/react';
import * as NextNavigation from 'next/navigation';
import { useWizardReturnTo, wizardReturnToParam } from './useWizardReturnTo';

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
