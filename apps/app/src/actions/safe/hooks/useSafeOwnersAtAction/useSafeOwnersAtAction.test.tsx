import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { getAddress } from 'viem';
import { generateSafeInfo } from '@/plugins/safeMultisigPlugin/testUtils/generators/safeInfo';
import { Network } from '@/shared/api/daoService';
import * as safeService from '@/shared/api/safeService';
import {
    FormWrapper,
    generateReactQueryResultError,
    generateReactQueryResultLoading,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { SafeActionType } from '../../types/enum/safeActionType';
import { useSafeOwnersAtAction } from './useSafeOwnersAtAction';

describe('useSafeOwnersAtAction hook', () => {
    const useSafeInfoSpy = jest.spyOn(safeService, 'useSafeInfo');

    const safeAddress = getAddress(
        '0x00000000000000000000000000000000000000f1',
    );
    const ownerA = getAddress('0x000000000000000000000000000000000000000a');
    const ownerB = getAddress('0x000000000000000000000000000000000000000b');
    const ownerD = getAddress('0x000000000000000000000000000000000000000d');

    const addOwnerAction = {
        type: SafeActionType.ADD_OWNER,
        to: safeAddress,
        inputData: {
            function: 'addOwnerWithThreshold',
            contract: 'Safe',
            parameters: [
                { name: 'owner', type: 'address', value: ownerD },
                { name: '_threshold', type: 'uint256', value: '3' },
            ],
        },
    };

    const createWrapper =
        (actions: unknown[]) =>
        ({ children }: { children: ReactNode }) => (
            <FormWrapper defaultValues={{ actions }}>{children}</FormWrapper>
        );

    beforeEach(() => {
        useSafeInfoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateSafeInfo({
                    owners: [ownerA, ownerB],
                    threshold: 2,
                }),
            }),
        );
    });

    afterEach(() => {
        useSafeInfoSpy.mockReset();
    });

    it('reads the Safe info on the network of the given chain', () => {
        renderHook(
            () => useSafeOwnersAtAction({ index: 0, safeAddress, chainId: 1 }),
            { wrapper: createWrapper([]) },
        );

        expect(useSafeInfoSpy).toHaveBeenCalledWith({
            urlParams: {
                network: Network.ETHEREUM_MAINNET,
                address: safeAddress,
            },
        });
    });

    it('returns the current state and the state after the Safe owner actions preceding the action', () => {
        const { result } = renderHook(
            () => useSafeOwnersAtAction({ index: 1, safeAddress, chainId: 1 }),
            { wrapper: createWrapper([addOwnerAction, {}]) },
        );

        expect(result.current.initialState).toEqual({
            owners: [ownerA, ownerB],
            threshold: 2,
        });
        expect(result.current.stateBefore).toEqual({
            owners: [ownerD, ownerA, ownerB],
            threshold: 3,
        });
        expect(result.current.getStateBefore()).toEqual(
            result.current.stateBefore,
        );
    });

    it('does not replay the action itself or the actions after it', () => {
        const { result } = renderHook(
            () => useSafeOwnersAtAction({ index: 0, safeAddress, chainId: 1 }),
            { wrapper: createWrapper([addOwnerAction]) },
        );

        expect(result.current.stateBefore).toEqual({
            owners: [ownerA, ownerB],
            threshold: 2,
        });
    });

    it('returns no state while the Safe info loads', () => {
        useSafeInfoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof safeService.useSafeInfo
            >,
        );
        const { result } = renderHook(
            () => useSafeOwnersAtAction({ index: 0, safeAddress, chainId: 1 }),
            { wrapper: createWrapper([]) },
        );

        expect(result.current.stateBefore).toBeUndefined();
        expect(result.current.getStateBefore()).toBeUndefined();
        expect(result.current.isError).toBe(false);
    });

    it('returns the error state when the Safe info cannot be read', () => {
        useSafeInfoSpy.mockReturnValue(
            generateReactQueryResultError({ error: new Error() }),
        );
        const { result } = renderHook(
            () => useSafeOwnersAtAction({ index: 0, safeAddress, chainId: 1 }),
            { wrapper: createWrapper([]) },
        );

        expect(result.current.isError).toBe(true);
    });
});
