import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Network } from '@/shared/api/daoService';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import * as workspaceQueryServiceModule from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccountInfo,
    WorkspaceAccountInfoStatus,
    WorkspaceAccountInfoType,
} from '../../api/workspaceQueryService';
import { useWorkspaceMemberUrl } from './useWorkspaceMemberUrl';

describe('useWorkspaceMemberUrl hook', () => {
    const useWorkspaceAccountsSpy = jest.spyOn(
        workspaceQueryServiceModule,
        'useWorkspaceAccounts',
    );

    const network = Network.ETHEREUM_MAINNET;
    const memberAddress = '0x95222290DD7278Aa3Ddd389Cc1E1d165CC4BAfe5';
    const accountAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const account = { network, address: accountAddress };

    const mockAccountInfo = (accountInfo?: Partial<IWorkspaceAccountInfo>) =>
        useWorkspaceAccountsSpy.mockReturnValue({
            data:
                accountInfo == null
                    ? undefined
                    : [
                          {
                              network,
                              address: accountAddress,
                              type: WorkspaceAccountInfoType.DAO,
                              status: WorkspaceAccountInfoStatus.AVAILABLE,
                              indexed: true,
                              name: 'DAO',
                              ...accountInfo,
                          },
                      ],
        } as ReturnType<
            typeof workspaceQueryServiceModule.useWorkspaceAccounts
        >);

    const renderOnRoute = (route: DaoRoute, address?: string) =>
        renderHook(() => useWorkspaceMemberUrl(address), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <DaoRouteContext.Provider value={route}>
                    {children}
                </DaoRouteContext.Provider>
            ),
        });

    beforeEach(() => {
        mockAccountInfo();
    });

    afterEach(() => {
        useWorkspaceAccountsSpy.mockReset();
    });

    it('builds the legacy member URL on a DAO route without looking the account up', () => {
        const { result } = renderOnRoute(
            { kind: 'dao', account: { network, address: 'mydao.dao.eth' } },
            memberAddress,
        );

        expect(result.current).toEqual(
            `/dao/${network}/mydao.dao.eth/members/${memberAddress}`,
        );
        expect(useWorkspaceAccountsSpy).toHaveBeenCalledWith(
            { body: { accounts: [] } },
            { enabled: false },
        );
    });

    it('builds the account member URL when the route account is a DAO, keeping the selection', () => {
        mockAccountInfo({ type: WorkspaceAccountInfoType.DAO });
        const { result } = renderOnRoute(
            { kind: 'workspace', ws: 'abc', account },
            memberAddress,
        );

        expect(result.current).toEqual(
            `/account/${network}/${accountAddress}/members/${memberAddress}?ws=abc`,
        );
        expect(useWorkspaceAccountsSpy).toHaveBeenCalledWith(
            { body: { accounts: [account] } },
            { enabled: true },
        );
    });

    it('returns no URL when the route account is a Safe, which has no member pages', () => {
        mockAccountInfo({ type: WorkspaceAccountInfoType.SAFE });
        const { result } = renderOnRoute(
            { kind: 'workspace', ws: 'abc', account },
            memberAddress,
        );

        expect(result.current).toBeUndefined();
    });

    it('returns no URL while the route account is being looked up', () => {
        const { result } = renderOnRoute(
            { kind: 'workspace', account },
            memberAddress,
        );

        expect(result.current).toBeUndefined();
    });

    it('returns no URL when the route account could not be verified', () => {
        mockAccountInfo({ status: WorkspaceAccountInfoStatus.UNAVAILABLE });
        const { result } = renderOnRoute(
            { kind: 'workspace', account },
            memberAddress,
        );

        expect(result.current).toBeUndefined();
    });

    it('returns no URL on a route that names no account', () => {
        const { result } = renderOnRoute(
            { kind: 'workspace', ws: 'abc' },
            memberAddress,
        );

        expect(result.current).toBeUndefined();
        expect(useWorkspaceAccountsSpy).toHaveBeenCalledWith(
            { body: { accounts: [] } },
            { enabled: false },
        );
    });

    it('returns no URL without a member address', () => {
        mockAccountInfo({ type: WorkspaceAccountInfoType.DAO });
        const { result } = renderOnRoute({ kind: 'workspace', account });

        expect(result.current).toBeUndefined();
    });
});
