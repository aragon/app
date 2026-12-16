import { QueryClient } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Network } from '@/shared/api/daoService';
import { ReactQueryWrapper } from '@/shared/testUtils';
import { workspaceQueryService } from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { useWorkspaceAccountInfos } from './useWorkspaceAccountInfos';

describe('useWorkspaceAccountInfos hook', () => {
    const getAccountsSpy = jest.spyOn(workspaceQueryService, 'getAccounts');

    const network = Network.ETHEREUM_SEPOLIA;
    const address = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const account: IWorkspaceAccount = {
        id: `${network}-${address}`,
        type: WorkspaceAccountType.SAFE,
        network,
        address,
    };

    const createWrapper = () => {
        const client = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        return ({ children }: { children?: ReactNode }) => (
            <ReactQueryWrapper client={client}>{children}</ReactQueryWrapper>
        );
    };

    afterEach(() => {
        getAccountsSpy.mockReset();
    });

    it('sends the network and address of each account only', async () => {
        getAccountsSpy.mockResolvedValue([]);

        renderHook(() => useWorkspaceAccountInfos([account]), {
            wrapper: createWrapper(),
        });

        await waitFor(() => expect(getAccountsSpy).toHaveBeenCalledTimes(1));
        expect(getAccountsSpy).toHaveBeenCalledWith({
            body: { accounts: [{ network, address }] },
        });
    });

    it('shares one request between readers passing their own options', async () => {
        getAccountsSpy.mockResolvedValue([]);

        renderHook(
            () => {
                useWorkspaceAccountInfos([account], { enabled: true });
                useWorkspaceAccountInfos([{ ...account }], {
                    refetchInterval: 30_000,
                });
            },
            { wrapper: createWrapper() },
        );

        await waitFor(() => expect(getAccountsSpy).toHaveBeenCalled());
        expect(getAccountsSpy).toHaveBeenCalledTimes(1);
    });
});
