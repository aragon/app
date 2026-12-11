import { renderHook } from '@testing-library/react';
import {
    decodeFunctionData,
    encodeFunctionData,
    getAddress,
    type Hex,
} from 'viem';
import * as wagmiActions from 'wagmi/actions';
import * as createProposalForm from '@/modules/governance/components/createProposalForm';
import { safeOwnerListSentinel } from '../../constants/safeOwnerListSentinel';
import {
    addOwnerWithThresholdAbi,
    safeOwnerManagerAbi,
} from '../../constants/safeOwnerManagerAbi';
import { buildSafeOwnerFormAction } from '../../testUtils';
import { SafeActionType } from '../../types/enum/safeActionType';
import { useSafeOwnerActionPrepare } from './useSafeOwnerActionPrepare';

jest.mock('@/modules/application/constants/wagmi', () => ({
    wagmiConfig: {},
}));

describe('useSafeOwnerActionPrepare hook', () => {
    const useCreateProposalFormContextSpy = jest.spyOn(
        createProposalForm,
        'useCreateProposalFormContext',
    );
    const readContractSpy = jest.spyOn(wagmiActions, 'readContract');

    const safeAddress = getAddress(
        '0x00000000000000000000000000000000000000f1',
    );
    const ownerA = getAddress('0x000000000000000000000000000000000000000a');
    const ownerB = getAddress('0x000000000000000000000000000000000000000b');
    const ownerD = getAddress('0x000000000000000000000000000000000000000d');

    const buildAction = (
        type: SafeActionType,
        parameters: Record<string, string>,
    ) => buildSafeOwnerFormAction(type, parameters);

    const addPrepareAction = jest.fn();

    beforeEach(() => {
        useCreateProposalFormContextSpy.mockReturnValue({
            addPrepareAction,
        } as unknown as ReturnType<
            typeof createProposalForm.useCreateProposalFormContext
        >);
        readContractSpy.mockResolvedValue([ownerA, ownerB]);
    });

    afterEach(() => {
        useCreateProposalFormContextSpy.mockReset();
        readContractSpy.mockReset();
        addPrepareAction.mockReset();
    });

    const getPrepareAction = () => {
        renderHook(() =>
            useSafeOwnerActionPrepare({
                actionType: SafeActionType.REMOVE_OWNER,
                chainId: 1,
            }),
        );

        expect(addPrepareAction).toHaveBeenCalledWith(
            SafeActionType.REMOVE_OWNER,
            expect.any(Function),
        );

        return addPrepareAction.mock.calls[0][1];
    };

    it('reads the owners of the Safe the action targets, on its chain', async () => {
        const prepareAction = getPrepareAction();
        const action = buildAction(SafeActionType.REMOVE_OWNER, {
            prevOwner: '',
            owner: ownerA,
            _threshold: '1',
        });

        await prepareAction(action, { actions: [action], index: 0 });

        expect(readContractSpy).toHaveBeenCalledWith(
            {},
            expect.objectContaining({
                chainId: 1,
                address: safeAddress,
                functionName: 'getOwners',
            }),
        );
    });

    it('encodes the action against the current owners, ignoring the previous owner set while composing', async () => {
        const prepareAction = getPrepareAction();
        const action = buildAction(SafeActionType.REMOVE_OWNER, {
            prevOwner: ownerB,
            owner: ownerA,
            _threshold: '1',
        });

        const data = await prepareAction(action, {
            actions: [action],
            index: 0,
        });

        expect(
            decodeFunctionData({ abi: safeOwnerManagerAbi, data: data as Hex })
                .args,
        ).toEqual([safeOwnerListSentinel, ownerA, BigInt(1)]);
    });

    it('encodes the action against the owners the actions preceding it leave', async () => {
        const prepareAction = getPrepareAction();
        const addAction = buildAction(SafeActionType.ADD_OWNER, {
            owner: ownerD,
            _threshold: '2',
        });
        const removeAction = buildAction(SafeActionType.REMOVE_OWNER, {
            prevOwner: '',
            owner: ownerA,
            _threshold: '2',
        });

        const data = await prepareAction(removeAction, {
            actions: [addAction, removeAction],
            index: 1,
        });

        expect(
            decodeFunctionData({ abi: safeOwnerManagerAbi, data: data as Hex })
                .args,
        ).toEqual([ownerD, ownerA, BigInt(2)]);
    });

    it('throws when the Safe would reject an action preceding the action, against its current owners', async () => {
        const prepareAction = getPrepareAction();
        // Owner D was added to the Safe while composing, it is not an owner now.
        const swapAction = buildAction(SafeActionType.SWAP_OWNER, {
            prevOwner: '',
            oldOwner: ownerD,
            newOwner: ownerB,
        });
        const removeAction = buildAction(SafeActionType.REMOVE_OWNER, {
            prevOwner: '',
            owner: ownerA,
            _threshold: '1',
        });

        await expect(
            prepareAction(removeAction, {
                actions: [{ type: 'Unknown' }, swapAction, removeAction],
                index: 2,
            }),
        ).rejects.toThrow(
            'app.actions.safe.safeOwnerActionError.NOT_OWNER (number=2)',
        );
    });

    it('throws when the Safe would reject the action itself, e.g. a threshold above the owners it leaves', async () => {
        const prepareAction = getPrepareAction();
        const action = buildAction(SafeActionType.REMOVE_OWNER, {
            prevOwner: '',
            owner: ownerA,
            _threshold: '2',
        });

        await expect(
            prepareAction(action, { actions: [action], index: 0 }),
        ).rejects.toThrow(
            'app.actions.safe.safeOwnerActionError.THRESHOLD_OUT_OF_RANGE (number=1)',
        );
    });

    it('throws when an action is not complete', async () => {
        const prepareAction = getPrepareAction();
        const action = buildAction(SafeActionType.REMOVE_OWNER, {
            prevOwner: '',
            owner: ownerA,
            _threshold: '',
        });

        await expect(
            prepareAction(action, { actions: [action], index: 0 }),
        ).rejects.toThrow(
            'app.actions.safe.safeOwnerActionError.INCOMPLETE (number=1)',
        );
    });

    it('throws when a preceding action changes the owners without being a Safe owner action', async () => {
        const prepareAction = getPrepareAction();
        const importedAction = {
            type: 'Unknown',
            to: safeAddress,
            data: encodeFunctionData({
                abi: [addOwnerWithThresholdAbi],
                args: [ownerD, BigInt(1)],
            }),
        };
        const removeAction = buildAction(SafeActionType.REMOVE_OWNER, {
            prevOwner: '',
            owner: ownerA,
            _threshold: '1',
        });

        await expect(
            prepareAction(removeAction, {
                actions: [importedAction, removeAction],
                index: 1,
            }),
        ).rejects.toThrow(
            'app.actions.safe.safeOwnerActionError.UNTRACKED_OWNER_CALL (number=1)',
        );
    });

    it('reports an invalid action preceding an untracked owner call, not the call', async () => {
        const prepareAction = getPrepareAction();
        // Owner D is not an owner, so the swap is invalid on its own, before the imported call.
        const swapAction = buildAction(SafeActionType.SWAP_OWNER, {
            prevOwner: '',
            oldOwner: ownerD,
            newOwner: ownerB,
        });
        const importedAction = {
            type: 'Unknown',
            to: safeAddress,
            data: encodeFunctionData({
                abi: [addOwnerWithThresholdAbi],
                args: [ownerD, BigInt(1)],
            }),
        };
        const removeAction = buildAction(SafeActionType.REMOVE_OWNER, {
            prevOwner: '',
            owner: ownerA,
            _threshold: '1',
        });

        await expect(
            prepareAction(removeAction, {
                actions: [swapAction, importedAction, removeAction],
                index: 2,
            }),
        ).rejects.toThrow(
            'app.actions.safe.safeOwnerActionError.NOT_OWNER (number=1)',
        );
    });
});
