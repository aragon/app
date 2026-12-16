import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useFormContext } from 'react-hook-form';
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

    const fieldNames = ['owner'] as const;

    const buildParams = (index: number) => ({
        index,
        fieldPrefix: `actions.[${index.toString()}]`,
        fieldNames,
        safeAddress,
        chainId: 1,
    });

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
        renderHook(() => useSafeOwnersAtAction(buildParams(0)), {
            wrapper: createWrapper([]),
        });

        expect(useSafeInfoSpy).toHaveBeenCalledWith({
            urlParams: {
                network: Network.ETHEREUM_MAINNET,
                address: safeAddress,
            },
        });
    });

    it('returns the current state and the state after the Safe owner actions preceding the action', () => {
        const { result } = renderHook(
            () => useSafeOwnersAtAction(buildParams(1)),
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
            () => useSafeOwnersAtAction(buildParams(0)),
            { wrapper: createWrapper([addOwnerAction]) },
        );

        expect(result.current.stateBefore).toEqual({
            owners: [ownerA, ownerB],
            threshold: 2,
        });
    });

    it('returns no state but the first preceding action the Safe would reject', () => {
        const addExistingOwnerAction = {
            ...addOwnerAction,
            inputData: {
                ...addOwnerAction.inputData,
                parameters: [
                    { name: 'owner', type: 'address', value: ownerA },
                    { name: '_threshold', type: 'uint256', value: '2' },
                ],
            },
        };
        const { result } = renderHook(
            () => useSafeOwnersAtAction(buildParams(2)),
            {
                wrapper: createWrapper([
                    addOwnerAction,
                    addExistingOwnerAction,
                    {},
                ]),
            },
        );

        expect(result.current.stateBefore).toBeUndefined();
        expect(result.current.invalidActionIndex).toEqual(1);
        expect(result.current.getStateBefore()).toBeUndefined();
    });

    it('validates the fields set when the state the action starts from changes', async () => {
        const removeAction = { owner: ownerD };
        const { result } = renderHook(
            () => ({
                hook: useSafeOwnersAtAction(buildParams(1)),
                form: useFormContext(),
            }),
            { wrapper: createWrapper([addOwnerAction, removeAction]) },
        );
        result.current.form.register('actions.[1].owner', {
            validate: () => {
                const owners = result.current.hook.getStateBefore()?.owners;

                return owners?.includes(ownerD) === true || 'notOwner';
            },
        });

        await act(() => {
            result.current.form.setValue('actions.0', {});
        });

        await waitFor(() =>
            expect(
                result.current.form.getFieldState('actions.[1].owner').error
                    ?.message,
            ).toEqual('notOwner'),
        );
    });

    it('does not validate the fields not set before the form is submitted', async () => {
        const triggerSpy = jest.fn();
        const { result } = renderHook(
            () => ({
                hook: useSafeOwnersAtAction(buildParams(1)),
                form: useFormContext(),
            }),
            { wrapper: createWrapper([addOwnerAction, {}]) },
        );
        result.current.form.register('actions.[1].owner', {
            validate: triggerSpy,
        });

        await act(() => {
            result.current.form.setValue('actions.0', {});
        });

        expect(triggerSpy).not.toHaveBeenCalled();
    });

    it('returns no state while the Safe info loads', () => {
        useSafeInfoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof safeService.useSafeInfo
            >,
        );
        const { result } = renderHook(
            () => useSafeOwnersAtAction(buildParams(0)),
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
            () => useSafeOwnersAtAction(buildParams(0)),
            { wrapper: createWrapper([]) },
        );

        expect(result.current.isError).toBe(true);
    });
});
