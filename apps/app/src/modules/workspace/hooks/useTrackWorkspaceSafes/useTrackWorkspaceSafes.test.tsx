import { QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Network } from '@/shared/api/daoService';
import { ReactQueryWrapper } from '@/shared/testUtils';
import {
    type IWorkspaceAccountInfo,
    type IWorkspaceTrackResult,
    useWorkspaceAccounts,
    WorkspaceAccountInfoStatus,
    WorkspaceAccountInfoType,
    WorkspaceQueryServiceKey,
    WorkspaceTrackStatus,
    workspaceAccountsRequestLimit,
    workspaceQueryService,
} from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { generateWorkspaceAccount } from '../../testUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';
import {
    getTrackRetryInterval,
    trackWorkspaceSafesMinRetryMs,
    trackWorkspaceSafesRetryJitterMs,
    useTrackWorkspaceSafes,
} from './useTrackWorkspaceSafes';

describe('useTrackWorkspaceSafes hook', () => {
    const trackAccountsSpy = jest.spyOn(workspaceQueryService, 'trackAccounts');
    const getAccountsSpy = jest.spyOn(workspaceQueryService, 'getAccounts');

    const buildAccount = (
        address: string,
        type = WorkspaceAccountType.SAFE,
        network = Network.ETHEREUM_SEPOLIA,
    ): IWorkspaceAccount =>
        generateWorkspaceAccount({
            id: workspaceUtils.buildAccountId({ network, address }),
            type,
            network,
            address,
        });

    const safeA = buildAccount('0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419');
    const safeB = buildAccount('0x1c8Cae0e29e1a0dc65f0f0E4C74DCE9f9C9F4a2B');
    const dao = buildAccount(
        '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
        WorkspaceAccountType.DAO,
    );
    const ref = ({ network, address }: IWorkspaceAccount) => ({
        network,
        address,
    });

    const result = (
        account: IWorkspaceAccount,
        values?: Partial<IWorkspaceTrackResult>,
    ): IWorkspaceTrackResult => ({
        ...ref(account),
        status: WorkspaceTrackStatus.TRACKED,
        ...values,
    });

    const accountInfo = (
        account: IWorkspaceAccount,
        values?: Partial<IWorkspaceAccountInfo>,
    ): IWorkspaceAccountInfo => ({
        ...ref(account),
        type: WorkspaceAccountInfoType.SAFE,
        status: WorkspaceAccountInfoStatus.AVAILABLE,
        indexed: false,
        ...values,
    });

    const renderTrack = (initialAccounts: IWorkspaceAccount[]) => {
        const client = new QueryClient();
        const Wrapper = ({ children }: { children?: ReactNode }) => (
            <ReactQueryWrapper client={client}>{children}</ReactQueryWrapper>
        );
        const view = renderHook(
            ({ accounts }: { accounts: IWorkspaceAccount[] }) =>
                useTrackWorkspaceSafes(accounts),
            { wrapper: Wrapper, initialProps: { accounts: initialAccounts } },
        );

        return { ...view, client, Wrapper };
    };

    // No jitter unless a test asks for it, so retries land at their retry time.
    let randomSpy: jest.SpyInstance;

    beforeEach(() => {
        randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0);
    });

    afterEach(() => {
        trackAccountsSpy.mockReset();
        getAccountsSpy.mockReset();
        randomSpy.mockRestore();
        jest.useRealTimers();
    });

    it('asks to track only the Safes of the workspace, in a stable order', async () => {
        trackAccountsSpy.mockResolvedValue([]);

        renderTrack([safeA, dao, safeB]);

        await waitFor(() => expect(trackAccountsSpy).toHaveBeenCalledTimes(1));
        const sorted = [safeA, safeB].sort((first, second) =>
            first.id.toLowerCase().localeCompare(second.id.toLowerCase()),
        );
        expect(trackAccountsSpy).toHaveBeenCalledWith({
            body: { accounts: sorted.map(ref) },
        });
    });

    it('does not call the backend for a workspace without Safes', async () => {
        renderTrack([dao]);
        renderTrack([]);

        await act(() => Promise.resolve());
        expect(trackAccountsSpy).not.toHaveBeenCalled();
    });

    it('asks once per set of Safes, however often the workspace renders or remounts', async () => {
        trackAccountsSpy.mockResolvedValue([result(safeA)]);
        const { rerender, unmount, Wrapper } = renderTrack([safeA]);
        await waitFor(() => expect(trackAccountsSpy).toHaveBeenCalledTimes(1));

        // A new array with the same Safes, e.g. after the workspace was read again.
        rerender({ accounts: [{ ...safeA }, dao] });
        unmount();
        renderHook(() => useTrackWorkspaceSafes([safeA]), { wrapper: Wrapper });

        await act(() => Promise.resolve());
        expect(trackAccountsSpy).toHaveBeenCalledTimes(1);
    });

    it('reads the account lookup again when it registered a Safe, which now syncs', async () => {
        trackAccountsSpy.mockResolvedValue([
            result(safeA, { status: WorkspaceTrackStatus.REGISTERED }),
        ]);
        const { client } = renderTrack([safeA]);
        const invalidateSpy = jest.spyOn(client, 'invalidateQueries');

        await waitFor(() =>
            expect(invalidateSpy).toHaveBeenCalledWith({
                queryKey: [WorkspaceQueryServiceKey.ACCOUNTS],
            }),
        );
    });

    it('starts a fresh account lookup when the first one is still in flight as a Safe is registered', async () => {
        let resolveTrack: (results: IWorkspaceTrackResult[]) => void = () =>
            undefined;
        trackAccountsSpy.mockReturnValue(
            new Promise((resolve) => {
                resolveTrack = resolve;
            }),
        );
        const staleInfo = accountInfo(safeA, { tracked: false });
        const freshInfo = accountInfo(safeA, { tracked: true });
        // The first lookup is read before the registration and answers last.
        let resolveStaleLookup: (infos: IWorkspaceAccountInfo[]) => void = () =>
            undefined;
        getAccountsSpy
            .mockReturnValueOnce(
                new Promise((resolve) => {
                    resolveStaleLookup = resolve;
                }),
            )
            .mockResolvedValue([freshInfo]);

        const client = new QueryClient();
        const Wrapper = ({ children }: { children?: ReactNode }) => (
            <ReactQueryWrapper client={client}>{children}</ReactQueryWrapper>
        );
        const { result: view } = renderHook(
            () => {
                useTrackWorkspaceSafes([safeA]);
                return useWorkspaceAccounts({
                    body: { accounts: [ref(safeA)] },
                });
            },
            { wrapper: Wrapper },
        );
        await waitFor(() => expect(getAccountsSpy).toHaveBeenCalledTimes(1));

        await act(async () => {
            resolveTrack([
                result(safeA, { status: WorkspaceTrackStatus.REGISTERED }),
            ]);
            await Promise.resolve();
        });
        await waitFor(() => expect(getAccountsSpy).toHaveBeenCalledTimes(2));
        act(() => resolveStaleLookup([staleInfo]));

        await waitFor(() => expect(view.current.data).toEqual([freshInfo]));
    });

    it('leaves the account lookup alone when nothing was registered', async () => {
        trackAccountsSpy.mockResolvedValue([result(safeA)]);
        const { client } = renderTrack([safeA]);
        const invalidateSpy = jest.spyOn(client, 'invalidateQueries');

        await waitFor(() => expect(trackAccountsSpy).toHaveBeenCalledTimes(1));
        await act(() => Promise.resolve());
        expect(invalidateSpy).not.toHaveBeenCalled();
    });

    it('asks again as soon as a Safe is added', async () => {
        trackAccountsSpy.mockResolvedValue([]);
        const { rerender } = renderTrack([safeA]);
        await waitFor(() => expect(trackAccountsSpy).toHaveBeenCalledTimes(1));

        rerender({ accounts: [safeA, safeB] });

        await waitFor(() => expect(trackAccountsSpy).toHaveBeenCalledTimes(2));
        expect(trackAccountsSpy.mock.calls[1][0].body.accounts).toHaveLength(2);
    });

    it('drops a failed request without retrying it, also when the workspace remounts', async () => {
        trackAccountsSpy.mockRejectedValue(new Error('Not found'));
        const { result: view, unmount, Wrapper } = renderTrack([safeA]);
        await waitFor(() => expect(trackAccountsSpy).toHaveBeenCalledTimes(1));

        expect(view.current).toBeUndefined();
        unmount();
        renderHook(() => useTrackWorkspaceSafes([safeA]), { wrapper: Wrapper });

        await act(() => Promise.resolve());
        expect(trackAccountsSpy).toHaveBeenCalledTimes(1);
    });

    it('asks again after the retry time of a Safe the backend could not register yet', async () => {
        jest.useFakeTimers();
        trackAccountsSpy
            .mockResolvedValueOnce([
                result(safeA, {
                    status: WorkspaceTrackStatus.DEFERRED,
                    retryAfter: 120,
                }),
            ])
            .mockResolvedValue([
                result(safeA, { status: WorkspaceTrackStatus.REGISTERED }),
            ]);

        renderTrack([safeA]);
        await waitFor(() => expect(trackAccountsSpy).toHaveBeenCalledTimes(1));

        await act(() => jest.advanceTimersByTimeAsync(119_000));
        expect(trackAccountsSpy).toHaveBeenCalledTimes(1);

        await act(() => jest.advanceTimersByTimeAsync(1000));
        await waitFor(() => expect(trackAccountsSpy).toHaveBeenCalledTimes(2));

        // Every answer is final now, so nothing is asked again.
        await act(() => jest.advanceTimersByTimeAsync(10 * 60_000));
        expect(trackAccountsSpy).toHaveBeenCalledTimes(2);
    });

    it('spreads the retries of deferred Safes by a random delay drawn once per page', async () => {
        jest.useFakeTimers();
        // Any later draw would move the retry.
        randomSpy.mockReturnValueOnce(0.5).mockReturnValue(0.9);
        const jitterMs = 0.5 * trackWorkspaceSafesRetryJitterMs;
        trackAccountsSpy.mockResolvedValue([
            result(safeA, {
                status: WorkspaceTrackStatus.DEFERRED,
                retryAfter: 120,
            }),
        ]);

        const { rerender } = renderTrack([safeA]);
        await waitFor(() => expect(trackAccountsSpy).toHaveBeenCalledTimes(1));

        // Renders in between do not move the retry.
        await act(() => jest.advanceTimersByTimeAsync(60_000));
        rerender({ accounts: [safeA] });
        await act(() =>
            jest.advanceTimersByTimeAsync(60_000 + jitterMs - 1000),
        );
        expect(trackAccountsSpy).toHaveBeenCalledTimes(1);

        await act(() => jest.advanceTimersByTimeAsync(1000));
        await waitFor(() => expect(trackAccountsSpy).toHaveBeenCalledTimes(2));
    });

    it('sends no more Safes than one request takes', async () => {
        trackAccountsSpy.mockResolvedValue([]);
        const safes = Array.from(
            { length: workspaceAccountsRequestLimit + 5 },
            (_, index) =>
                buildAccount(`0x${(index + 1).toString(16).padStart(40, '0')}`),
        );

        renderTrack(safes);

        await waitFor(() => expect(trackAccountsSpy).toHaveBeenCalledTimes(1));
        expect(trackAccountsSpy.mock.calls[0][0].body.accounts).toHaveLength(
            workspaceAccountsRequestLimit,
        );
    });

    describe('getTrackRetryInterval', () => {
        it('never asks again when every answer is final', () => {
            expect(getTrackRetryInterval()).toBe(false);
            expect(
                getTrackRetryInterval([
                    result(safeA, { status: WorkspaceTrackStatus.REGISTERED }),
                    result(safeB, { status: WorkspaceTrackStatus.UNSUPPORTED }),
                    // Unavailable with no retry time waits for the next session.
                    result(dao, { status: WorkspaceTrackStatus.UNAVAILABLE }),
                ]),
            ).toBe(false);
        });

        it('asks again at the soonest retry time, never sooner than the floor', () => {
            expect(
                getTrackRetryInterval([
                    result(safeA, {
                        status: WorkspaceTrackStatus.DEFERRED,
                        retryAfter: 900,
                    }),
                    result(safeB, {
                        status: WorkspaceTrackStatus.UNAVAILABLE,
                        retryAfter: 300,
                    }),
                ]),
            ).toBe(300_000);
            expect(
                getTrackRetryInterval([
                    result(safeA, {
                        status: WorkspaceTrackStatus.UNAVAILABLE,
                        retryAfter: 5,
                    }),
                ]),
            ).toBe(trackWorkspaceSafesMinRetryMs);
        });

        it('adds the jitter to the wait', () => {
            expect(
                getTrackRetryInterval(
                    [
                        result(safeA, {
                            status: WorkspaceTrackStatus.DEFERRED,
                            retryAfter: 120,
                        }),
                    ],
                    1000,
                ),
            ).toBe(121_000);
            expect(getTrackRetryInterval([], 1000)).toBe(false);
        });
    });
});
