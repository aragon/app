import { renderHook, waitFor } from '@testing-library/react';
import { Network } from '@/shared/api/daoService';
import { ReactQueryWrapper } from '@/shared/testUtils';
import {
    type IWorkspaceAccountValuation,
    WorkspaceAccountValuationStatus,
    workspaceAccountValuationsRequestLimit,
    workspaceQueryService,
} from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { useWorkspaceSafeValuations } from './useWorkspaceSafeValuations';

describe('useWorkspaceSafeValuations hook', () => {
    const getAccountValuationsSpy = jest.spyOn(
        workspaceQueryService,
        'getAccountValuations',
    );

    const buildAddress = (index: number) =>
        `0x${index.toString(16).padStart(40, '0')}`;

    const buildAccount = (
        index: number,
        overrides?: Partial<IWorkspaceAccount>,
    ): IWorkspaceAccount => {
        const address = buildAddress(index);
        const network = overrides?.network ?? Network.ETHEREUM_MAINNET;

        return {
            id: `${network}-${address}`,
            type: WorkspaceAccountType.SAFE,
            address,
            network,
            ...overrides,
        };
    };

    const buildValuation = ({
        network,
        address,
    }: {
        network: Network;
        address: string;
    }): IWorkspaceAccountValuation => ({
        network,
        address,
        status: WorkspaceAccountValuationStatus.AVAILABLE,
        tvl: { usd: '10.00', asOf: '2026-12-11T10:00:00.000Z' },
    });

    afterEach(() => {
        getAccountValuationsSpy.mockReset();
    });

    const renderValuations = (
        accounts: IWorkspaceAccount[],
        enabled?: boolean,
    ) =>
        renderHook(() => useWorkspaceSafeValuations({ accounts, enabled }), {
            wrapper: ReactQueryWrapper,
        });

    it('reads nothing when there are no Safes to value', () => {
        const { result } = renderValuations([]);

        expect(result.current).toEqual({ valuations: {}, isPending: false });
        expect(getAccountValuationsSpy).not.toHaveBeenCalled();
    });

    it('values only the Safes on a mainnet, leaving out DAOs and testnets', async () => {
        const safe = buildAccount(1);
        const dao = buildAccount(2, { type: WorkspaceAccountType.DAO });
        const testnetSafe = buildAccount(3, {
            network: Network.ETHEREUM_SEPOLIA,
        });
        getAccountValuationsSpy.mockImplementation(({ body }) =>
            Promise.resolve(body.accounts.map(buildValuation)),
        );

        const { result } = renderValuations([safe, dao, testnetSafe]);

        await waitFor(() => expect(result.current.isPending).toBe(false));
        expect(getAccountValuationsSpy).toHaveBeenCalledTimes(1);
        expect(getAccountValuationsSpy).toHaveBeenCalledWith({
            body: {
                accounts: [{ network: safe.network, address: safe.address }],
            },
        });
        expect(Object.keys(result.current.valuations)).toEqual([safe.id]);
    });

    it('splits the Safes into requests the backend accepts', async () => {
        const accounts = Array.from(
            { length: workspaceAccountValuationsRequestLimit + 1 },
            (_, index) => buildAccount(index + 1),
        );
        getAccountValuationsSpy.mockImplementation(({ body }) =>
            Promise.resolve(body.accounts.map(buildValuation)),
        );

        const { result } = renderValuations(accounts);

        await waitFor(() => expect(result.current.isPending).toBe(false));
        expect(getAccountValuationsSpy).toHaveBeenCalledTimes(2);
        expect(
            getAccountValuationsSpy.mock.calls.map(
                ([{ body }]) => body.accounts.length,
            ),
        ).toEqual([workspaceAccountValuationsRequestLimit, 1]);
        expect(Object.keys(result.current.valuations)).toHaveLength(
            accounts.length,
        );
    });

    it('does not read while disabled', () => {
        const { result } = renderValuations([buildAccount(1)], false);

        expect(result.current.isPending).toBe(false);
        expect(getAccountValuationsSpy).not.toHaveBeenCalled();
    });

    it('leaves the values out when the read fails', async () => {
        getAccountValuationsSpy.mockRejectedValue(new Error('not found'));

        const { result } = renderValuations([buildAccount(1)]);

        await waitFor(() => expect(result.current.isPending).toBe(false));
        expect(result.current.valuations).toEqual({});
    });
});
