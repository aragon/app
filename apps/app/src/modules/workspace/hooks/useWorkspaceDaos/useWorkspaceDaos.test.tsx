import { QueryClient } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import * as useCurrentWorkspaceModule from '@/modules/addressBook/hooks/useCurrentWorkspace';
import { daoOptions, daoService, Network } from '@/shared/api/daoService';
import { generateDao, ReactQueryWrapper } from '@/shared/testUtils';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { generateWorkspace } from '../../testUtils';
import { useWorkspaceDaos } from './useWorkspaceDaos';

describe('useWorkspaceDaos hook', () => {
    const getDaoSpy = jest.spyOn(daoService, 'getDao');

    afterEach(() => {
        getDaoSpy.mockReset();
    });

    const generateAccount = (
        account?: Partial<IWorkspaceAccount>,
    ): IWorkspaceAccount => ({
        id: 'ethereum-mainnet-0xDao',
        type: WorkspaceAccountType.DAO,
        address: '0xDao',
        network: Network.ETHEREUM_MAINNET,
        ...account,
    });

    const createWrapper = (client: QueryClient) => {
        const Wrapper = ({ children }: { children?: ReactNode }) => (
            <ReactQueryWrapper client={client}>{children}</ReactQueryWrapper>
        );

        return Wrapper;
    };

    it('reads the DAO of every DAO account and ignores other accounts', async () => {
        const daoAccount = generateAccount();
        const safeAccount = generateAccount({
            id: 'ethereum-mainnet-0xSafe',
            type: WorkspaceAccountType.SAFE,
        });
        const dao = generateDao({ id: daoAccount.id });
        getDaoSpy.mockResolvedValue(dao);

        const { result } = renderHook(
            () => useWorkspaceDaos([daoAccount, safeAccount]),
            { wrapper: createWrapper(new QueryClient()) },
        );

        await waitFor(() => expect(result.current.isPending).toBeFalsy());
        expect(getDaoSpy).toHaveBeenCalledTimes(1);
        expect(getDaoSpy).toHaveBeenCalledWith({
            urlParams: { id: daoAccount.id },
        });
        expect(result.current.daos).toEqual({ [daoAccount.id]: dao });
    });

    it('shows your avatar and description of the DAO, keeps its own name, and leaves the cached DAO as it is', async () => {
        const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
        const account = generateAccount({
            id: `${Network.ETHEREUM_MAINNET}-${address}`,
            address,
        });
        const avatar = 'ipfs://QmX4q3fu1QkSfdVFUAmSUWziCmnXtitp2TVKLbrFVBcPvv';
        const useCurrentWorkspaceSpy = jest
            .spyOn(useCurrentWorkspaceModule, 'useCurrentWorkspace')
            .mockReturnValue(
                generateWorkspace({
                    aliases: [
                        {
                            address,
                            network: Network.ETHEREUM_MAINNET,
                            name: 'Your name',
                            avatar,
                            description: 'Your description',
                            updatedAt: 1,
                        },
                    ],
                }),
            );
        const dao = generateDao({
            id: account.id,
            name: 'Indexed name',
            avatar: 'indexed-avatar',
            description: 'Indexed description',
        });
        getDaoSpy.mockResolvedValue(dao);
        const client = new QueryClient();

        const { result } = renderHook(() => useWorkspaceDaos([account]), {
            wrapper: createWrapper(client),
        });

        await waitFor(() => expect(result.current.isPending).toBeFalsy());
        expect(result.current.daos[account.id]).toEqual({
            ...dao,
            avatar,
            description: 'Your description',
        });
        expect(
            client.getQueryData(
                daoOptions({ urlParams: { id: account.id } }).queryKey,
            ),
        ).toEqual(
            expect.objectContaining({
                name: 'Indexed name',
                avatar: 'indexed-avatar',
                description: 'Indexed description',
            }),
        );
        useCurrentWorkspaceSpy.mockRestore();
    });
});
