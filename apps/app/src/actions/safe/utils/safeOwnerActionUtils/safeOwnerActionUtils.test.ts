import { decodeFunctionData, getAddress, type Hex, zeroAddress } from 'viem';
import { safeOwnerListSentinel } from '../../constants/safeOwnerListSentinel';
import { safeOwnerManagerAbi } from '../../constants/safeOwnerManagerAbi';
import { SafeActionType } from '../../types/enum/safeActionType';
import { SafeNewOwnerError } from '../../types/enum/safeNewOwnerError';
import {
    type ISafeOwnerActionInput,
    safeOwnerActionUtils,
} from './safeOwnerActionUtils';

describe('safeOwnerActionUtils', () => {
    const ownerA = getAddress('0x000000000000000000000000000000000000000a');
    const ownerB = getAddress('0x000000000000000000000000000000000000000b');
    const ownerC = getAddress('0x000000000000000000000000000000000000000c');
    const ownerD = getAddress('0x000000000000000000000000000000000000000d');
    const ownerE = getAddress('0x000000000000000000000000000000000000000e');
    const safeAddress = getAddress(
        '0x00000000000000000000000000000000000000f1',
    );

    const buildAction = (
        type: string,
        parameters: Record<string, unknown>,
    ): ISafeOwnerActionInput => ({
        type,
        inputData: {
            function: 'fn',
            contract: 'Safe',
            parameters: Object.entries(parameters).map(([name, value]) => ({
                name,
                type: name === '_threshold' ? 'uint256' : 'address',
                value,
            })),
        },
    });

    const addOwner = (owner: unknown, threshold: unknown) =>
        buildAction(SafeActionType.ADD_OWNER, {
            owner,
            _threshold: threshold,
        });

    const removeOwner = (owner: unknown, threshold: unknown) =>
        buildAction(SafeActionType.REMOVE_OWNER, {
            prevOwner: '',
            owner,
            _threshold: threshold,
        });

    const swapOwner = (oldOwner: unknown, newOwner: unknown) =>
        buildAction(SafeActionType.SWAP_OWNER, {
            prevOwner: '',
            oldOwner,
            newOwner,
        });

    const initialState = { owners: [ownerA, ownerB, ownerC], threshold: 2 };

    const decode = (data: Hex) =>
        decodeFunctionData({ abi: safeOwnerManagerAbi, data });

    describe('applyOwnerActions', () => {
        it('adds an owner first in the list and sets the threshold', () => {
            const result = safeOwnerActionUtils.applyOwnerActions(
                initialState,
                [addOwner(ownerD, '3')],
            );

            expect(result).toEqual({
                owners: [ownerD, ownerA, ownerB, ownerC],
                threshold: 3,
            });
        });

        it('removes an owner and sets the threshold', () => {
            const result = safeOwnerActionUtils.applyOwnerActions(
                initialState,
                [removeOwner(ownerB.toLowerCase(), 1)],
            );

            expect(result).toEqual({ owners: [ownerA, ownerC], threshold: 1 });
        });

        it('replaces a swapped owner in place and keeps the threshold', () => {
            const result = safeOwnerActionUtils.applyOwnerActions(
                initialState,
                [swapOwner(ownerB, ownerD)],
            );

            expect(result).toEqual({
                owners: [ownerA, ownerD, ownerC],
                threshold: 2,
            });
        });

        it('replays the actions in order', () => {
            const result = safeOwnerActionUtils.applyOwnerActions(
                initialState,
                [
                    addOwner(ownerD, 2),
                    removeOwner(ownerA, 2),
                    swapOwner(ownerC, ownerE),
                ],
            );

            expect(result).toEqual({
                owners: [ownerD, ownerB, ownerE],
                threshold: 2,
            });
        });

        it('skips actions of other types, without inputData or with incomplete parameters', () => {
            const result = safeOwnerActionUtils.applyOwnerActions(
                initialState,
                [
                    buildAction('Unknown', { owner: ownerD, _threshold: 1 }),
                    buildAction('CustomAction', { owner: ownerD }),
                    { type: SafeActionType.ADD_OWNER, inputData: null },
                    addOwner('', 3),
                    addOwner(ownerD, ''),
                    addOwner(ownerD, 0),
                    removeOwner('not-an-address', 1),
                    swapOwner(ownerA, undefined),
                ],
            );

            expect(result).toEqual(initialState);
        });
    });

    describe('getStateBefore', () => {
        it('replays the actions preceding the given index only', () => {
            const actions = [
                addOwner(ownerD, 3),
                removeOwner(ownerA, 2),
                swapOwner(ownerB, ownerE),
            ];

            const result = safeOwnerActionUtils.getStateBefore(
                initialState,
                actions,
                2,
            );

            expect(result).toEqual({
                owners: [ownerD, ownerB, ownerC],
                threshold: 2,
            });
        });
    });

    describe('getNewOwnerError', () => {
        it('accepts an address that is not an owner yet', () => {
            expect(
                safeOwnerActionUtils.getNewOwnerError(
                    ownerD,
                    initialState.owners,
                    safeAddress,
                ),
            ).toBeUndefined();
        });

        it.each([undefined, '', 'not-an-address', ownerD.replace('d', 'D')])(
            'rejects %s as an invalid address',
            (address) => {
                expect(
                    safeOwnerActionUtils.getNewOwnerError(
                        address,
                        initialState.owners,
                        safeAddress,
                    ),
                ).toEqual(SafeNewOwnerError.INVALID_ADDRESS);
            },
        );

        it.each([zeroAddress, safeOwnerListSentinel, safeAddress])(
            'rejects the reserved address %s',
            (address) => {
                expect(
                    safeOwnerActionUtils.getNewOwnerError(
                        address,
                        initialState.owners,
                        safeAddress,
                    ),
                ).toEqual(SafeNewOwnerError.RESERVED_ADDRESS);
            },
        );

        it('rejects an address that is already an owner', () => {
            expect(
                safeOwnerActionUtils.getNewOwnerError(
                    ownerB.toLowerCase(),
                    initialState.owners,
                    safeAddress,
                ),
            ).toEqual(SafeNewOwnerError.ALREADY_OWNER);
        });
    });

    describe('isOwner', () => {
        it('compares the addresses case-insensitively', () => {
            expect(
                safeOwnerActionUtils.isOwner(
                    initialState.owners,
                    ownerC.toLowerCase(),
                ),
            ).toBe(true);
        });

        it('returns false for an address that is not an owner or no address', () => {
            expect(
                safeOwnerActionUtils.isOwner(initialState.owners, ownerD),
            ).toBe(false);
            expect(
                safeOwnerActionUtils.isOwner(initialState.owners, undefined),
            ).toBe(false);
        });
    });

    describe('getPrevOwner', () => {
        it('returns the list sentinel for the first owner', () => {
            expect(
                safeOwnerActionUtils.getPrevOwner(initialState.owners, ownerA),
            ).toEqual(safeOwnerListSentinel);
        });

        it('returns the owner before the given one, comparing addresses case-insensitively', () => {
            expect(
                safeOwnerActionUtils.getPrevOwner(
                    initialState.owners,
                    ownerC.toLowerCase(),
                ),
            ).toEqual(ownerB);
        });

        it('throws when the address is not an owner', () => {
            expect(() =>
                safeOwnerActionUtils.getPrevOwner(initialState.owners, ownerD),
            ).toThrow();
        });
    });

    describe('encodeOwnerAction', () => {
        it('encodes an add owner action', () => {
            const data = safeOwnerActionUtils.encodeOwnerAction(
                addOwner(ownerD, '3'),
                initialState.owners,
            );

            expect(decode(data)).toEqual({
                functionName: 'addOwnerWithThreshold',
                args: [ownerD, BigInt(3)],
            });
        });

        it('encodes a remove owner action with the owner before it as previous owner', () => {
            const data = safeOwnerActionUtils.encodeOwnerAction(
                removeOwner(ownerB, 1),
                initialState.owners,
            );

            expect(decode(data)).toEqual({
                functionName: 'removeOwner',
                args: [ownerA, ownerB, BigInt(1)],
            });
        });

        it('encodes a swap owner action of the first owner with the list sentinel as previous owner', () => {
            const data = safeOwnerActionUtils.encodeOwnerAction(
                swapOwner(ownerA, ownerD),
                initialState.owners,
            );

            expect(decode(data)).toEqual({
                functionName: 'swapOwner',
                args: [safeOwnerListSentinel, ownerA, ownerD],
            });
        });

        it.each([
            {
                name: 'add D then remove A',
                actions: [addOwner(ownerD, 2), removeOwner(ownerA, 2)],
                prevOwner: ownerD,
            },
            {
                name: 'remove B then remove C',
                actions: [removeOwner(ownerB, 1), removeOwner(ownerC, 1)],
                prevOwner: ownerA,
            },
            {
                name: 'swap A for D then swap B',
                actions: [swapOwner(ownerA, ownerD), swapOwner(ownerB, ownerE)],
                prevOwner: ownerD,
            },
        ])(
            'computes the previous owner against the owners the earlier actions leave: $name',
            ({ actions, prevOwner }) => {
                const lastIndex = actions.length - 1;
                const { owners } = safeOwnerActionUtils.applyOwnerActions(
                    initialState,
                    actions.slice(0, lastIndex),
                );

                const data = safeOwnerActionUtils.encodeOwnerAction(
                    actions[lastIndex],
                    owners,
                );

                expect(decode(data).args?.[0]).toEqual(prevOwner);
            },
        );

        it('throws when the parameters are not complete', () => {
            expect(() =>
                safeOwnerActionUtils.encodeOwnerAction(
                    addOwner(ownerD, ''),
                    initialState.owners,
                ),
            ).toThrow();
        });

        it('throws when the removed owner is not an owner', () => {
            expect(() =>
                safeOwnerActionUtils.encodeOwnerAction(
                    removeOwner(ownerD, 1),
                    initialState.owners,
                ),
            ).toThrow();
        });

        it('throws for an action that is not a Safe owner action', () => {
            expect(() =>
                safeOwnerActionUtils.encodeOwnerAction(
                    buildAction('Unknown', {}),
                    initialState.owners,
                ),
            ).toThrow();
        });
    });
});
