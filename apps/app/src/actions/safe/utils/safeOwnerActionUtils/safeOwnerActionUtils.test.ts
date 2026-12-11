import {
    decodeFunctionData,
    encodeFunctionData,
    getAddress,
    type Hex,
    zeroAddress,
} from 'viem';
import type { IProposalAction } from '@/modules/governance/api/governanceService';
import { generateProposalAction } from '@/modules/governance/testUtils';
import { safeActionTypeAbi } from '../../constants/safeActionTypeAbi';
import { safeOwnerListSentinel } from '../../constants/safeOwnerListSentinel';
import {
    addOwnerWithThresholdAbi,
    safeOwnerManagerAbi,
} from '../../constants/safeOwnerManagerAbi';
import { buildBackendSafeOwnerAction } from '../../testUtils';
import { SafeActionType } from '../../types/enum/safeActionType';
import { SafeNewOwnerError } from '../../types/enum/safeNewOwnerError';
import { SafeOwnerActionError } from '../../types/enum/safeOwnerActionError';
import type { SafeOwnerAction } from '../../types/safeOwnerAction';
import { safeOwnerActionUtils } from './safeOwnerActionUtils';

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
    ): IProposalAction =>
        generateProposalAction({
            type,
            inputData: {
                // The function a Safe owner action calls, which the parameters are read against.
                function:
                    safeActionTypeAbi[type as SafeActionType]?.name ?? 'fn',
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
        }) as SafeOwnerAction;

    const removeOwner = (owner: unknown, threshold: unknown) =>
        buildAction(SafeActionType.REMOVE_OWNER, {
            prevOwner: '',
            owner,
            _threshold: threshold,
        }) as SafeOwnerAction;

    const swapOwner = (oldOwner: unknown, newOwner: unknown) =>
        buildAction(SafeActionType.SWAP_OWNER, {
            prevOwner: '',
            oldOwner,
            newOwner,
        }) as SafeOwnerAction;

    const initialState = { owners: [ownerA, ownerB, ownerC], threshold: 2 };

    const decode = (data: Hex) =>
        decodeFunctionData({ abi: safeOwnerManagerAbi, data });

    const replay = (
        actions: IProposalAction[],
        params: { endIndex?: number; skipIncomplete?: boolean } = {},
    ) =>
        safeOwnerActionUtils.replayOwnerActions({
            state: initialState,
            actions,
            safeAddress,
            ...params,
        });

    describe('getActionParameters', () => {
        it('reads the parameters of an action decoded by the backend by their position in the ABI', () => {
            const [add, remove, swap] = [
                buildBackendSafeOwnerAction(SafeActionType.ADD_OWNER, [
                    ownerD,
                    '3',
                ]),
                buildBackendSafeOwnerAction(SafeActionType.REMOVE_OWNER, [
                    ownerA,
                    ownerB,
                    '1',
                ]),
                buildBackendSafeOwnerAction(SafeActionType.SWAP_OWNER, [
                    safeOwnerListSentinel,
                    ownerA,
                    ownerE,
                ]),
            ] as unknown as SafeOwnerAction[];

            expect(safeOwnerActionUtils.getActionParameters(add)).toEqual(
                expect.objectContaining({ owner: ownerD, threshold: 3 }),
            );
            expect(safeOwnerActionUtils.getActionParameters(remove)).toEqual(
                expect.objectContaining({ owner: ownerB, threshold: 1 }),
            );
            expect(safeOwnerActionUtils.getActionParameters(swap)).toEqual(
                expect.objectContaining({ oldOwner: ownerA, newOwner: ownerE }),
            );
        });

        it('reads nothing from an action whose parameter types do not match the function it names', () => {
            const action = buildBackendSafeOwnerAction(
                SafeActionType.ADD_OWNER,
                [ownerD, '3'],
            );
            action.inputData!.parameters[1].type = 'address';

            expect(
                safeOwnerActionUtils.getActionParameters(
                    action as unknown as SafeOwnerAction,
                ),
            ).toEqual({});
        });
    });

    describe('replayOwnerActions', () => {
        it('adds an owner first in the list and sets the threshold', () => {
            expect(replay([addOwner(ownerD, '3')])).toEqual({
                state: {
                    owners: [ownerD, ownerA, ownerB, ownerC],
                    threshold: 3,
                },
            });
        });

        it('removes an owner and sets the threshold', () => {
            expect(replay([removeOwner(ownerB.toLowerCase(), 1)])).toEqual({
                state: { owners: [ownerA, ownerC], threshold: 1 },
            });
        });

        it('replaces a swapped owner in place and keeps the threshold', () => {
            expect(replay([swapOwner(ownerB, ownerD)])).toEqual({
                state: { owners: [ownerA, ownerD, ownerC], threshold: 2 },
            });
        });

        it('replays the actions in order', () => {
            const actions = [
                addOwner(ownerD, 2),
                removeOwner(ownerA, 2),
                swapOwner(ownerC, ownerE),
            ];

            expect(replay(actions)).toEqual({
                state: { owners: [ownerD, ownerB, ownerE], threshold: 2 },
            });
        });

        it('replays the actions before the end index only', () => {
            const actions = [
                addOwner(ownerD, 3),
                removeOwner(ownerA, 2),
                swapOwner(ownerB, ownerE),
            ];

            expect(replay(actions, { endIndex: 2 })).toEqual({
                state: { owners: [ownerD, ownerB, ownerC], threshold: 2 },
            });
        });

        it('skips actions of other types', () => {
            const actions = [
                buildAction('Unknown', { owner: ownerD, _threshold: 1 }),
                buildAction('CustomAction', { owner: ownerD }),
            ];

            expect(replay(actions)).toEqual({ state: initialState });
        });

        it('skips actions with incomplete parameters when asked to', () => {
            const actions = [
                generateProposalAction({
                    type: SafeActionType.ADD_OWNER,
                    inputData: null,
                }),
                addOwner('', 3),
                addOwner(ownerD, ''),
                addOwner(ownerD, 0),
                removeOwner('not-an-address', 1),
                swapOwner(ownerA, undefined),
            ];

            expect(replay(actions, { skipIncomplete: true })).toEqual({
                state: initialState,
            });
        });

        it('rejects an action with incomplete parameters by default', () => {
            const actions = [swapOwner(ownerA, ownerD), addOwner(ownerE, '')];

            expect(replay(actions)).toEqual({
                state: { owners: [ownerD, ownerB, ownerC], threshold: 2 },
                invalidAction: {
                    index: 1,
                    error: SafeOwnerActionError.INCOMPLETE,
                },
            });
        });

        it('stops at the first action the Safe would reject, so that no owner is listed twice', () => {
            const actions = [
                addOwner(ownerA, 2),
                removeOwner(ownerA, 1),
                addOwner(ownerD, 2),
            ];

            expect(replay(actions)).toEqual({
                state: initialState,
                invalidAction: {
                    index: 0,
                    error: SafeNewOwnerError.ALREADY_OWNER,
                },
            });
        });

        it('does not apply the threshold of a removal of an address that is not an owner', () => {
            const actions = [removeOwner(ownerD, 1)];

            expect(replay(actions, { skipIncomplete: true })).toEqual({
                state: initialState,
                invalidAction: {
                    index: 0,
                    error: SafeOwnerActionError.NOT_OWNER,
                },
            });
        });
    });

    describe('getStateBefore', () => {
        it('replays the actions preceding the given index, skipping the incomplete ones', () => {
            const actions = [
                addOwner(ownerD, 3),
                addOwner('', 3),
                removeOwner(ownerA, 2),
                swapOwner(ownerB, ownerE),
            ];

            const result = safeOwnerActionUtils.getStateBefore(
                initialState,
                actions,
                3,
                safeAddress,
            );

            expect(result).toEqual({
                state: { owners: [ownerD, ownerB, ownerC], threshold: 2 },
            });
        });

        it('returns the first preceding action the Safe would reject', () => {
            const actions = [
                removeOwner(ownerA, 2),
                swapOwner(ownerA, ownerD),
                addOwner(ownerE, 2),
            ];

            const result = safeOwnerActionUtils.getStateBefore(
                initialState,
                actions,
                2,
                safeAddress,
            );

            expect(result.invalidAction).toEqual({
                index: 1,
                error: SafeOwnerActionError.NOT_OWNER,
            });
        });
    });

    describe('getOwnerActionError', () => {
        const getError = (action: IProposalAction) =>
            safeOwnerActionUtils.getOwnerActionError(
                action,
                initialState,
                safeAddress,
            );

        it.each([
            { name: 'an added owner', action: addOwner(ownerD, 4) },
            { name: 'a removed owner', action: removeOwner(ownerA, 2) },
            { name: 'a swapped owner', action: swapOwner(ownerA, ownerD) },
            {
                name: 'an action of another type',
                action: buildAction('Unknown', {}),
            },
        ])('accepts $name', ({ action }) => {
            expect(getError(action)).toBeUndefined();
        });

        it.each([
            {
                name: 'an added owner without threshold',
                action: addOwner(ownerD, ''),
                error: SafeOwnerActionError.INCOMPLETE,
            },
            {
                name: 'an added owner that is already one',
                action: addOwner(ownerA, 2),
                error: SafeNewOwnerError.ALREADY_OWNER,
            },
            {
                name: 'an added owner that is reserved',
                action: addOwner(safeAddress, 2),
                error: SafeNewOwnerError.RESERVED_ADDRESS,
            },
            {
                name: 'a threshold above the owners after an addition',
                action: addOwner(ownerD, 5),
                error: SafeOwnerActionError.THRESHOLD_OUT_OF_RANGE,
            },
            {
                name: 'a removed address that is not an owner',
                action: removeOwner(ownerD, 1),
                error: SafeOwnerActionError.NOT_OWNER,
            },
            {
                name: 'a threshold above the owners after a removal',
                action: removeOwner(ownerA, 3),
                error: SafeOwnerActionError.THRESHOLD_OUT_OF_RANGE,
            },
            {
                name: 'a replaced address that is not an owner',
                action: swapOwner(ownerD, ownerE),
                error: SafeOwnerActionError.NOT_OWNER,
            },
            {
                name: 'a new owner that is already one',
                action: swapOwner(ownerA, ownerB),
                error: SafeNewOwnerError.ALREADY_OWNER,
            },
        ])('rejects $name', ({ action, error }) => {
            expect(getError(action)).toEqual(error);
        });

        it('rejects the removal of the last owner', () => {
            expect(
                safeOwnerActionUtils.getOwnerActionError(
                    removeOwner(ownerA, 1),
                    { owners: [ownerA], threshold: 1 },
                    safeAddress,
                ),
            ).toEqual(SafeOwnerActionError.LAST_OWNER);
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
                const { owners } = replay(actions, {
                    endIndex: lastIndex,
                }).state;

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
                    // Not a Safe owner action, despite the type the function takes.
                    buildAction('Unknown', {}) as unknown as SafeOwnerAction,
                    initialState.owners,
                ),
            ).toThrow();
        });
    });

    describe('isUntrackedOwnerCall', () => {
        const addOwnerData = encodeFunctionData({
            abi: [addOwnerWithThresholdAbi],
            args: [ownerD, BigInt(1)],
        });

        it('detects an action of another type calling an owner function of the Safe by its selector', () => {
            const action = {
                type: 'Unknown',
                to: safeAddress,
                data: addOwnerData,
            };

            expect(
                safeOwnerActionUtils.isUntrackedOwnerCall(action, safeAddress),
            ).toBe(true);
        });

        it('detects a contract call to an owner function of the Safe by its function name', () => {
            const action = {
                type: 'Unknown',
                to: safeAddress,
                data: '',
                inputData: {
                    function: 'swapOwner',
                    contract: 'Safe',
                    parameters: [],
                },
            };

            expect(
                safeOwnerActionUtils.isUntrackedOwnerCall(action, safeAddress),
            ).toBe(true);
        });

        it('ignores the Safe owner actions, which the replay follows', () => {
            const action = {
                type: SafeActionType.ADD_OWNER,
                to: safeAddress,
                data: addOwnerData,
            };

            expect(
                safeOwnerActionUtils.isUntrackedOwnerCall(action, safeAddress),
            ).toBe(false);
        });

        it('ignores calls to another address and other functions of the Safe', () => {
            expect(
                safeOwnerActionUtils.isUntrackedOwnerCall(
                    { type: 'Unknown', to: ownerA, data: addOwnerData },
                    safeAddress,
                ),
            ).toBe(false);
            expect(
                safeOwnerActionUtils.isUntrackedOwnerCall(
                    { type: 'Unknown', to: safeAddress, data: '0x12345678' },
                    safeAddress,
                ),
            ).toBe(false);
        });
    });
});
