import { renderHook } from '@testing-library/react';
import * as NextNavigation from 'next/navigation';
import type { ReactNode } from 'react';
import type { DaoRoute } from './daoRoute';
import { DaoRouteContext, useDaoRoute } from './useDaoRoute';

describe('useDaoRoute hook', () => {
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');

    beforeEach(() => {
        usePathnameSpy.mockReturnValue('/dao/ethereum-mainnet/0x123');
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams() as unknown as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );
    });

    afterEach(() => {
        usePathnameSpy.mockReset();
        useSearchParamsSpy.mockReset();
    });

    it('returns the route of the provider, e.g. the route a dialog was opened on', () => {
        const route: DaoRoute = {
            kind: 'workspace',
            ws: 'abc',
            scope: 'scope-id',
        };
        const wrapper = ({ children }: { children: ReactNode }) => (
            <DaoRouteContext.Provider value={route}>
                {children}
            </DaoRouteContext.Provider>
        );

        const { result } = renderHook(() => useDaoRoute(), { wrapper });

        expect(result.current).toEqual(route);
    });

    it('reads a DAO route and the account of its path from the URL without a provider', () => {
        const { result } = renderHook(() => useDaoRoute());

        expect(result.current).toEqual({
            kind: 'dao',
            account: { network: 'ethereum-mainnet', address: '0x123' },
        });
    });

    it('reads a workspace route and its selection from the URL without a provider', () => {
        usePathnameSpy.mockReturnValue('/proposals');
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams(
                'ws=abc&scope=scope-id',
            ) as unknown as ReturnType<typeof NextNavigation.useSearchParams>,
        );

        const { result } = renderHook(() => useDaoRoute());

        expect(result.current).toEqual({
            kind: 'workspace',
            ws: 'abc',
            scope: 'scope-id',
        });
    });
});
