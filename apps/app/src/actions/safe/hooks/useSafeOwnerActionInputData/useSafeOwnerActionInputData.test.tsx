import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useFormContext } from 'react-hook-form';
import { getAddress } from 'viem';
import { FormWrapper } from '@/shared/testUtils';
import { safeOwnerListSentinel } from '../../constants/safeOwnerListSentinel';
import { SafeActionType } from '../../types/enum/safeActionType';
import {
    type IUseSafeOwnerActionInputDataParams,
    useSafeOwnerActionInputData,
} from './useSafeOwnerActionInputData';

describe('useSafeOwnerActionInputData hook', () => {
    const ownerA = getAddress('0x000000000000000000000000000000000000000a');
    const ownerB = getAddress('0x000000000000000000000000000000000000000b');
    const ownerD = getAddress('0x000000000000000000000000000000000000000d');
    const fieldPrefix = 'actions.[0]';

    const wrapper = ({ children }: { children: ReactNode }) => (
        <FormWrapper defaultValues={{ actions: [{}] }}>{children}</FormWrapper>
    );

    const renderParameters = (
        params: Omit<IUseSafeOwnerActionInputDataParams, 'fieldPrefix'>,
    ) => {
        const { result } = renderHook(
            () => {
                useSafeOwnerActionInputData({ fieldPrefix, ...params });

                return useFormContext();
            },
            { wrapper },
        );

        return result.current.getValues(`${fieldPrefix}.inputData.parameters`);
    };

    it('sets the parameters of an add owner action', () => {
        const parameters = renderParameters({
            actionType: SafeActionType.ADD_OWNER,
            ownersBefore: [ownerA, ownerB],
            owner: ownerD,
            threshold: 2,
        });

        expect(parameters).toEqual([
            { name: 'owner', type: 'address', value: ownerD },
            { name: '_threshold', type: 'uint256', value: '2' },
        ]);
    });

    it('sets the parameters of a remove owner action, with the owner before the removed one', () => {
        const parameters = renderParameters({
            actionType: SafeActionType.REMOVE_OWNER,
            ownersBefore: [ownerA, ownerB],
            owner: ownerB,
            threshold: 1,
        });

        expect(parameters).toEqual([
            { name: 'prevOwner', type: 'address', value: ownerA },
            { name: 'owner', type: 'address', value: ownerB },
            { name: '_threshold', type: 'uint256', value: '1' },
        ]);
    });

    it('sets the parameters of a swap owner action, with the list sentinel before the first owner', () => {
        const parameters = renderParameters({
            actionType: SafeActionType.SWAP_OWNER,
            ownersBefore: [ownerA, ownerB],
            oldOwner: ownerA,
            newOwner: ownerD,
        });

        expect(parameters).toEqual([
            {
                name: 'prevOwner',
                type: 'address',
                value: safeOwnerListSentinel,
            },
            { name: 'oldOwner', type: 'address', value: ownerA },
            { name: 'newOwner', type: 'address', value: ownerD },
        ]);
    });

    it('leaves the values not set yet, and the previous owner of an address that is not an owner, empty', () => {
        const parameters = renderParameters({
            actionType: SafeActionType.REMOVE_OWNER,
            ownersBefore: [ownerA, ownerB],
            owner: ownerD,
        });

        expect(parameters).toEqual([
            { name: 'prevOwner', type: 'address', value: '' },
            { name: 'owner', type: 'address', value: ownerD },
            { name: '_threshold', type: 'uint256', value: '' },
        ]);
    });

    it('leaves the previous owner empty while the owners load', () => {
        const parameters = renderParameters({
            actionType: SafeActionType.SWAP_OWNER,
            oldOwner: ownerA,
        });

        expect(parameters[0]).toEqual({
            name: 'prevOwner',
            type: 'address',
            value: '',
        });
    });
});
