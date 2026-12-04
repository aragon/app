import { QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Network } from '@/shared/api/daoService';
import { ReactQueryWrapper } from '@/shared/testUtils';
import {
    type IWorkspaceAccountInfo,
    type IWorkspaceAccountRef,
    WorkspaceAccountInfoStatus,
    WorkspaceAccountInfoType,
    WorkspaceQueryServiceKey,
    workspaceQueryService,
} from '../../api/workspaceQueryService';
import {
    type IWorkspace,
    type IWorkspaceAccount,
    WorkspaceAccountType,
    workspaceService,
} from '../../api/workspaceService';
import { workspaceUtils } from '../../utils/workspaceUtils';
import { CurrentWorkspaceIdContext } from '../useCurrentWorkspaceId';
import {
    useWorkspaceSyncingSafes,
    type WorkspaceSyncedList,
    workspaceSyncPollWindowMs,
    workspaceSyncRefetchMs,
    workspaceSyncSlowRefetchMs,
} from './useWorkspaceSyncingSafes';

describe('useWorkspaceSyncingSafes hook', () => {
    const getWorkspaceSpy = jest.spyOn(workspaceService, 'getWorkspace');
    const getAccountsSpy = jest.spyOn(workspaceQueryService, 'getAccounts');

    const network = Network.ETHEREUM_SEPOLIA;

    const buildAccount = (
        address: string,
        type = WorkspaceAccountType.SAFE,
    ): IWorkspaceAccount => ({
        id: workspaceUtils.buildAccountId({ network, address }),
        type,
        network,
        address,
    });

    const syncingSafe = buildAccount(
        '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
    );
    const syncedSafe = buildAccount(
        '0x1c8Cae0e29e1a0dc65f0f0E4C74DCE9f9C9F4a2B',
    );
    const dao = buildAccount(
        '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
        WorkspaceAccountType.DAO,
    );
    const ref = ({ address }: IWorkspaceAccount): IWorkspaceAccountRef => ({
        network,
        address,
    });

    const info = (
        account: IWorkspaceAccount,
        values: Partial<IWorkspaceAccountInfo>,
    ): IWorkspaceAccountInfo => ({
        ...ref(account),
        type:
            account.type === WorkspaceAccountType.SAFE
                ? WorkspaceAccountInfoType.SAFE
                : WorkspaceAccountInfoType.DAO,
        status: WorkspaceAccountInfoStatus.AVAILABLE,
        indexed: account.type === WorkspaceAccountType.DAO,
        ...values,
    });

    const buildWorkspace = (accounts: IWorkspaceAccount[]): IWorkspace => ({
        id: 'demo',
        name: 'Workspace',
        description: '',
        avatar: null,
        links: [],
        accounts,
        targets: [],
    });

    const renderSyncing = (
        accounts: IWorkspaceAccountRef[],
        workspaceId: string | null = 'demo',
        list: WorkspaceSyncedList = WorkspaceQueryServiceKey.TRANSACTIONS,
    ) => {
        const client = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
        const Wrapper = ({ children }: { children?: ReactNode }) => (
            <ReactQueryWrapper client={client}>
                <CurrentWorkspaceIdContext.Provider value={workspaceId}>
                    {children}
                </CurrentWorkspaceIdContext.Provider>
            </ReactQueryWrapper>
        );

        const view = renderHook(
            () => useWorkspaceSyncingSafes(accounts, list),
            {
                wrapper: Wrapper,
            },
        );

        return { ...view, client };
    };

    beforeEach(() => {
        getWorkspaceSpy.mockResolvedValue(
            buildWorkspace([dao, syncingSafe, syncedSafe]),
        );
    });

    afterEach(() => {
        getWorkspaceSpy.mockReset();
        getAccountsSpy.mockReset();
        jest.useRealTimers();
    });

    it('reports the Safes of the selection the backend tracks but has not indexed yet', async () => {
        getAccountsSpy.mockResolvedValue([
            info(dao, {}),
            // The lookup answers with checksummed addresses; the selection may use any casing.
            info(syncingSafe, { tracked: true, indexed: false }),
            info(syncedSafe, { tracked: true, indexed: true }),
        ]);

        const { result } = renderSyncing([
            ref(dao),
            {
                network,
                address: syncingSafe.address.toLowerCase(),
            },
            ref(syncedSafe),
        ]);

        await waitFor(() => expect(result.current.isSyncing).toBe(true));
        expect(result.current.syncingAccounts).toEqual([
            { network, address: syncingSafe.address.toLowerCase() },
        ]);
        expect(result.current.refetchInterval).toBe(workspaceSyncRefetchMs);
    });

    it('reads the lookup of every account of the workspace, as the account options do', async () => {
        getAccountsSpy.mockResolvedValue([]);

        renderSyncing([ref(syncingSafe)]);

        await waitFor(() => expect(getAccountsSpy).toHaveBeenCalledTimes(1));
        expect(getAccountsSpy).toHaveBeenCalledWith({
            body: { accounts: [ref(dao), ref(syncingSafe), ref(syncedSafe)] },
        });
    });

    it('reports nothing for a Safe outside the selection, a synced or untracked Safe, or a DAO', async () => {
        getAccountsSpy.mockResolvedValue([
            info(dao, {}),
            info(syncingSafe, { tracked: true, indexed: false }),
            info(syncedSafe, { tracked: false, indexed: false }),
        ]);

        const { result } = renderSyncing([ref(dao), ref(syncedSafe)]);

        await waitFor(() => expect(getAccountsSpy).toHaveBeenCalled());
        await act(() => Promise.resolve());
        expect(result.current).toEqual({
            syncingAccounts: [],
            isSyncing: false,
            isDelayed: false,
            refetchInterval: false,
        });
    });

    it('reads nothing outside a workspace, or for a workspace without Safes', async () => {
        const outside = renderSyncing([ref(syncingSafe)], null);
        getWorkspaceSpy.mockResolvedValue(buildWorkspace([dao]));
        renderSyncing([ref(dao)]);

        await waitFor(() => expect(getWorkspaceSpy).toHaveBeenCalledTimes(1));
        await act(() => Promise.resolve());
        expect(getAccountsSpy).not.toHaveBeenCalled();
        expect(outside.result.current.isSyncing).toBe(false);
    });

    it('reads the lookup again while a Safe syncs and stops once it is indexed', async () => {
        jest.useFakeTimers();
        getAccountsSpy
            .mockResolvedValueOnce([
                info(syncingSafe, { tracked: true, indexed: false }),
            ])
            .mockResolvedValue([
                info(syncingSafe, { tracked: true, indexed: true }),
            ]);

        const { result } = renderSyncing([ref(syncingSafe)]);
        await waitFor(() => expect(result.current.isSyncing).toBe(true));

        await act(() => jest.advanceTimersByTimeAsync(workspaceSyncRefetchMs));
        await waitFor(() => expect(result.current.isSyncing).toBe(false));
        expect(result.current.refetchInterval).toBe(false);

        await act(() =>
            jest.advanceTimersByTimeAsync(5 * workspaceSyncRefetchMs),
        );
        expect(getAccountsSpy).toHaveBeenCalledTimes(2);
    });

    it('reads the lists once more when a Safe of the workspace is done syncing', async () => {
        jest.useFakeTimers();
        getAccountsSpy
            .mockResolvedValueOnce([
                info(syncingSafe, { tracked: true, indexed: false }),
            ])
            .mockResolvedValue([
                info(syncingSafe, { tracked: true, indexed: true }),
            ]);

        const { result, client } = renderSyncing([ref(syncingSafe)]);
        const invalidateSpy = jest.spyOn(client, 'invalidateQueries');
        await waitFor(() => expect(result.current.isSyncing).toBe(true));
        expect(invalidateSpy).not.toHaveBeenCalled();

        await act(() => jest.advanceTimersByTimeAsync(workspaceSyncRefetchMs));
        await waitFor(() => expect(result.current.isSyncing).toBe(false));

        expect(invalidateSpy).toHaveBeenCalledTimes(1);
        expect(invalidateSpy).toHaveBeenCalledWith(
            { queryKey: [WorkspaceQueryServiceKey.TRANSACTIONS] },
            { cancelRefetch: false },
        );
    });

    it('leaves the lists alone for a Safe that was already synced or is still syncing', async () => {
        jest.useFakeTimers();
        getAccountsSpy.mockResolvedValue([
            info(syncingSafe, { tracked: true, indexed: false }),
            info(syncedSafe, { tracked: true, indexed: true }),
        ]);

        const { result, client } = renderSyncing([ref(syncingSafe)]);
        const invalidateSpy = jest.spyOn(client, 'invalidateQueries');
        await waitFor(() => expect(result.current.isSyncing).toBe(true));
        await act(() =>
            jest.advanceTimersByTimeAsync(2 * workspaceSyncRefetchMs),
        );

        expect(getAccountsSpy.mock.calls.length).toBeGreaterThan(1);
        expect(invalidateSpy).not.toHaveBeenCalled();
    });

    it('reports a Safe still syncing past the poll window as late, and reads it again at the slower pace', async () => {
        jest.useFakeTimers();
        getAccountsSpy.mockResolvedValue([
            info(syncingSafe, { tracked: true, indexed: false }),
        ]);

        const { result, rerender } = renderSyncing([ref(syncingSafe)]);
        await waitFor(() => expect(result.current.isSyncing).toBe(true));
        expect(result.current.isDelayed).toBe(false);

        await act(() =>
            jest.advanceTimersByTimeAsync(workspaceSyncPollWindowMs),
        );
        rerender();

        expect(result.current).toEqual(
            expect.objectContaining({
                isSyncing: true,
                isDelayed: true,
                refetchInterval: workspaceSyncSlowRefetchMs,
            }),
        );

        // One read per slow interval, not per fast one. The interval is set after each read, so allow the read
        // that was already due at the old pace.
        const calls = getAccountsSpy.mock.calls.length;
        await act(() =>
            jest.advanceTimersByTimeAsync(workspaceSyncSlowRefetchMs),
        );
        expect(getAccountsSpy.mock.calls.length - calls).toBeLessThanOrEqual(2);
        const slowCalls = getAccountsSpy.mock.calls.length;
        await act(() =>
            jest.advanceTimersByTimeAsync(workspaceSyncSlowRefetchMs),
        );
        expect(getAccountsSpy).toHaveBeenCalledTimes(slowCalls + 1);
    });

    it('starts the window of a Safe when it is first seen syncing, not when the page opened', async () => {
        jest.useFakeTimers();
        getAccountsSpy.mockResolvedValue([
            info(syncingSafe, { tracked: true, indexed: false }),
            info(syncedSafe, { tracked: false, indexed: false }),
        ]);

        const { result, rerender, client } = renderSyncing([
            ref(syncingSafe),
            ref(syncedSafe),
        ]);
        await waitFor(() => expect(result.current.isSyncing).toBe(true));
        await act(() =>
            jest.advanceTimersByTimeAsync(workspaceSyncPollWindowMs),
        );
        rerender();
        expect(result.current.isDelayed).toBe(true);

        // The other Safe is registered on the open page, e.g. once the backend's hourly cap lets it in.
        getAccountsSpy.mockResolvedValue([
            info(syncingSafe, { tracked: true, indexed: false }),
            info(syncedSafe, { tracked: true, indexed: false }),
        ]);
        await act(() =>
            client.invalidateQueries({
                queryKey: [WorkspaceQueryServiceKey.ACCOUNTS],
            }),
        );

        await waitFor(() =>
            expect(result.current.syncingAccounts).toHaveLength(2),
        );
        expect(result.current).toEqual(
            expect.objectContaining({
                isDelayed: false,
                refetchInterval: workspaceSyncRefetchMs,
            }),
        );

        await act(() =>
            jest.advanceTimersByTimeAsync(workspaceSyncPollWindowMs),
        );
        rerender();
        expect(result.current).toEqual(
            expect.objectContaining({
                isDelayed: true,
                refetchInterval: workspaceSyncSlowRefetchMs,
            }),
        );
    });

    describe('asset list', () => {
        const renderAssets = (accounts: IWorkspaceAccountRef[]) =>
            renderSyncing(
                accounts,
                'demo',
                WorkspaceQueryServiceKey.ASSET_LIST,
            );

        it('reports a Safe as synced once its transfers are, while its history is still backfilled', async () => {
            jest.useFakeTimers();
            getAccountsSpy.mockResolvedValue([
                info(syncingSafe, {
                    tracked: true,
                    transfersIndexed: true,
                    indexed: false,
                }),
                info(syncedSafe, {
                    tracked: true,
                    transfersIndexed: false,
                    indexed: false,
                }),
            ]);

            const { result } = renderAssets([
                ref(syncingSafe),
                ref(syncedSafe),
            ]);

            await waitFor(() => expect(result.current.isSyncing).toBe(true));
            expect(result.current.syncingAccounts).toEqual([ref(syncedSafe)]);
        });

        it('stops reading the lookup once the transfers are synced, however long the backfill stalls', async () => {
            jest.useFakeTimers();
            getAccountsSpy
                .mockResolvedValueOnce([
                    info(syncingSafe, { tracked: true, indexed: false }),
                ])
                .mockResolvedValue([
                    info(syncingSafe, {
                        tracked: true,
                        transfersIndexed: true,
                        indexed: false,
                    }),
                ]);

            const { result, client } = renderAssets([ref(syncingSafe)]);
            const invalidateSpy = jest.spyOn(client, 'invalidateQueries');
            await waitFor(() => expect(result.current.isSyncing).toBe(true));

            await act(() =>
                jest.advanceTimersByTimeAsync(workspaceSyncRefetchMs),
            );
            await waitFor(() => expect(result.current.isSyncing).toBe(false));
            expect(result.current.refetchInterval).toBe(false);
            expect(invalidateSpy).toHaveBeenCalledTimes(1);
            expect(invalidateSpy).toHaveBeenCalledWith(
                { queryKey: [WorkspaceQueryServiceKey.ASSET_LIST] },
                { cancelRefetch: false },
            );

            await act(() =>
                jest.advanceTimersByTimeAsync(workspaceSyncSlowRefetchMs),
            );
            expect(getAccountsSpy).toHaveBeenCalledTimes(2);
        });
    });
});
