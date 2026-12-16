import { addressUtils, invariant } from '@aragon/gov-ui-kit';
import {
    encodeFunctionData,
    type Hex,
    toFunctionSelector,
    zeroAddress,
} from 'viem';
import type { IProposalAction } from '@/modules/governance/api/governanceService';
import { safeActionTypeAbi } from '../../constants/safeActionTypeAbi';
import { safeOwnerListSentinel } from '../../constants/safeOwnerListSentinel';
import {
    addOwnerWithThresholdAbi,
    removeOwnerAbi,
    swapOwnerAbi,
} from '../../constants/safeOwnerManagerAbi';
import { SafeActionType } from '../../types/enum/safeActionType';
import { SafeNewOwnerError } from '../../types/enum/safeNewOwnerError';
import { SafeOwnerActionError } from '../../types/enum/safeOwnerActionError';
import type { SafeOwnerAction } from '../../types/safeOwnerAction';

const ownerChangeAbis = [
    addOwnerWithThresholdAbi,
    removeOwnerAbi,
    swapOwnerAbi,
];

const ownerChangeSelectors = ownerChangeAbis.map((abi) =>
    toFunctionSelector(abi).toLowerCase(),
);

/**
 * Owners and threshold of a Safe.
 */
export interface ISafeOwnerState {
    /**
     * Owners in the order of the Safe's owner list, as `getOwners()` returns them.
     */
    owners: string[];
    /**
     * Number of owner signatures the Safe requires.
     */
    threshold: number;
}

/**
 * Parameters of a Safe owner action, undefined when not set or not valid.
 */
export interface ISafeOwnerActionParameters {
    /**
     * Owner added or removed.
     */
    owner?: Hex;
    /**
     * Threshold of the Safe after the action.
     */
    threshold?: number;
    /**
     * Owner replaced.
     */
    oldOwner?: Hex;
    /**
     * Owner replacing the old one.
     */
    newOwner?: Hex;
}

/**
 * Why the Safe would reject an owner action.
 */
export type SafeOwnerActionErrorType = SafeOwnerActionError | SafeNewOwnerError;

/**
 * Safe owner action the Safe would reject, and why.
 */
export interface ISafeOwnerInvalidAction {
    /**
     * Index of the action in the actions replayed.
     */
    index: number;
    /**
     * Why the Safe would reject the action.
     */
    error: SafeOwnerActionErrorType;
}

export interface IReplayOwnerActionsParams {
    /**
     * Owners and threshold before the actions.
     */
    state: ISafeOwnerState;
    /**
     * Actions to replay, in execution order.
     */
    actions: Pick<IProposalAction, 'type' | 'inputData'>[];
    /**
     * Address of the Safe the actions run on.
     */
    safeAddress: string;
    /**
     * Index of the first action not replayed. Every action is replayed when undefined.
     */
    endIndex?: number;
    /**
     * Whether an action with incomplete parameters is skipped, as one being composed, rather than rejected.
     * @default false
     */
    skipIncomplete?: boolean;
}

/**
 * Result of replaying Safe owner actions.
 */
export interface ISafeOwnerReplay {
    /**
     * Owners and threshold after the actions replayed, or right before the invalid action when there is one.
     */
    state: ISafeOwnerState;
    /**
     * First action the Safe would reject, the replay stops at it. Undefined when the Safe runs all the actions.
     */
    invalidAction?: ISafeOwnerInvalidAction;
}

class SafeOwnerActionUtils {
    /**
     * Reads the parameters of a Safe owner action from its `inputData`, by name.
     * @param action - Safe owner action.
     * @returns The parameters set and valid.
     */
    getActionParameters = (
        action: SafeOwnerAction,
    ): ISafeOwnerActionParameters => this.readParameters(action);

    /**
     * Reads the Safe owner action parameters of any action, as the replay goes through actions of every type.
     */
    private readParameters = (
        action: Pick<IProposalAction, 'type' | 'inputData'>,
    ): ISafeOwnerActionParameters => ({
        owner: this.getAddressParameter(action, 'owner'),
        threshold: this.getThresholdParameter(action),
        oldOwner: this.getAddressParameter(action, 'oldOwner'),
        newOwner: this.getAddressParameter(action, 'newOwner'),
    });

    /**
     * Replays the Safe owner actions on the given state, in order, as the Safe applies them: an added owner goes first
     * in the list, a removed owner is taken out and a swapped owner is replaced in place. The replay stops at the first
     * action the Safe would reject, so that no impossible state (e.g. an owner listed twice) reaches the actions after
     * it. Actions of other types are skipped.
     * @param params - State, actions and Safe to replay them on.
     * @returns Owners and threshold after the actions, and the first action the Safe would reject.
     */
    replayOwnerActions = (
        params: IReplayOwnerActionsParams,
    ): ISafeOwnerReplay => {
        const {
            state,
            actions,
            safeAddress,
            endIndex = actions.length,
            skipIncomplete = false,
        } = params;

        let currentState = state;

        for (const [index, action] of actions.slice(0, endIndex).entries()) {
            const error = this.getOwnerActionError(
                action,
                currentState,
                safeAddress,
            );

            if (error === SafeOwnerActionError.INCOMPLETE && skipIncomplete) {
                continue;
            }

            if (error != null) {
                return { state: currentState, invalidAction: { index, error } };
            }

            currentState = this.applyOwnerAction(currentState, action);
        }

        return { state: currentState };
    };

    /**
     * Returns the owners and threshold the action at the given index starts from, while the actions are composed: the
     * given state after the Safe owner actions preceding it, skipping the ones not complete yet.
     * @param state - Owners and threshold before all the actions.
     * @param actions - All the actions, in execution order.
     * @param index - Index of the action.
     * @param safeAddress - Address of the Safe the actions run on.
     * @returns Owners and threshold before the action, and the first preceding action the Safe would reject.
     */
    getStateBefore = (
        state: ISafeOwnerState,
        actions: Pick<IProposalAction, 'type' | 'inputData'>[],
        index: number,
        safeAddress: string,
    ): ISafeOwnerReplay =>
        this.replayOwnerActions({
            state,
            actions,
            safeAddress,
            endIndex: index,
            skipIncomplete: true,
        });

    /**
     * Checks a Safe owner action as the Safe contract does, against the owners and threshold it starts from.
     * @param action - Action to check.
     * @param state - Owners and threshold of the Safe right before the action.
     * @param safeAddress - Address of the Safe.
     * @returns Why the Safe would reject the action, or undefined when it runs it or it is not a Safe owner action.
     */
    getOwnerActionError = (
        action: Pick<IProposalAction, 'type' | 'inputData'>,
        state: ISafeOwnerState,
        safeAddress: string,
    ): SafeOwnerActionErrorType | undefined => {
        const { owners } = state;

        switch (action.type) {
            case SafeActionType.ADD_OWNER: {
                const owner = this.getAddressParameter(action, 'owner');
                const threshold = this.getThresholdParameter(action);

                if (owner == null) {
                    return SafeOwnerActionError.INCOMPLETE;
                }

                const ownerError = this.getNewOwnerError(
                    owner,
                    owners,
                    safeAddress,
                );

                if (ownerError != null) {
                    return ownerError;
                }

                return this.getThresholdError(threshold, owners.length + 1);
            }
            case SafeActionType.REMOVE_OWNER: {
                const owner = this.getAddressParameter(action, 'owner');
                const threshold = this.getThresholdParameter(action);

                if (owner == null) {
                    return SafeOwnerActionError.INCOMPLETE;
                }

                if (!this.isOwner(owners, owner)) {
                    return SafeOwnerActionError.NOT_OWNER;
                }

                if (owners.length <= 1) {
                    return SafeOwnerActionError.LAST_OWNER;
                }

                return this.getThresholdError(threshold, owners.length - 1);
            }
            case SafeActionType.SWAP_OWNER: {
                const oldOwner = this.getAddressParameter(action, 'oldOwner');
                const newOwner = this.getAddressParameter(action, 'newOwner');

                if (oldOwner == null || newOwner == null) {
                    return SafeOwnerActionError.INCOMPLETE;
                }

                if (!this.isOwner(owners, oldOwner)) {
                    return SafeOwnerActionError.NOT_OWNER;
                }

                return this.getNewOwnerError(newOwner, owners, safeAddress);
            }
            default:
                return undefined;
        }
    };

    /**
     * Checks whether an action calls an owner function of the Safe without being one of the Safe owner actions, e.g.
     * an imported action, a contract call or raw calldata. The replay cannot follow such a call, so the owners it
     * leaves are unknown.
     * @param action - Action to check.
     * @param safeAddress - Address of the Safe.
     * @returns True when the action changes the owners of the Safe outside the Safe owner actions.
     */
    isUntrackedOwnerCall = (
        action: Pick<IProposalAction, 'type' | 'to'> &
            Partial<Pick<IProposalAction, 'data' | 'inputData'>>,
        safeAddress: string,
    ): boolean => {
        const isOwnerAction = Object.values(SafeActionType).includes(
            action.type as SafeActionType,
        );

        if (
            isOwnerAction ||
            !addressUtils.isAddressEqual(action.to, safeAddress)
        ) {
            return false;
        }

        const selector = action.data?.slice(0, 10).toLowerCase();
        const isOwnerSelector =
            selector != null && ownerChangeSelectors.includes(selector);
        // A contract call only has its calldata once prepared, so its function is checked too.
        const isOwnerFunction = ownerChangeAbis.some(
            ({ name }) => name === action.inputData?.function,
        );

        return isOwnerSelector || isOwnerFunction;
    };

    /**
     * Checks whether an address can be added as owner of a Safe, as the Safe contract does.
     * @param address - Address to add as owner.
     * @param owners - Owners of the Safe when the address is added.
     * @param safeAddress - Address of the Safe.
     * @returns Why the address cannot be added, or undefined when it can.
     */
    getNewOwnerError = (
        address: string | undefined,
        owners: string[],
        safeAddress: string,
    ): SafeNewOwnerError | undefined => {
        if (
            address == null ||
            !addressUtils.isAddress(address, { strict: true })
        ) {
            return SafeNewOwnerError.INVALID_ADDRESS;
        }

        const isReservedAddress = [
            zeroAddress,
            safeOwnerListSentinel,
            safeAddress,
        ].some((reserved) => addressUtils.isAddressEqual(reserved, address));

        if (isReservedAddress) {
            return SafeNewOwnerError.RESERVED_ADDRESS;
        }

        if (this.isOwner(owners, address)) {
            return SafeNewOwnerError.ALREADY_OWNER;
        }

        return undefined;
    };

    /**
     * Checks whether an address is in the given owners.
     * @param owners - Owners of the Safe.
     * @param address - Address to check.
     * @returns True when the address is an owner.
     */
    isOwner = (owners: string[], address?: string): boolean =>
        owners.some((owner) => addressUtils.isAddressEqual(owner, address));

    /**
     * Returns the owner before the given one in the Safe's owner list, or the list sentinel for the first owner.
     * @param owners - Owners in the order of the Safe's owner list.
     * @param owner - Owner to get the previous owner of.
     * @returns The previous owner.
     */
    getPrevOwner = (owners: string[], owner: string): string => {
        const index = owners.findIndex((current) =>
            addressUtils.isAddressEqual(current, owner),
        );
        invariant(
            index >= 0,
            `safeOwnerActionUtils: ${owner} is not an owner of the Safe.`,
        );

        return index === 0 ? safeOwnerListSentinel : owners[index - 1];
    };

    /**
     * Encodes the calldata of a Safe owner action, with the previous owner computed from the owners the Safe has when
     * the action runs.
     * @param action - Safe owner action with complete parameters.
     * @param ownersBefore - Owners of the Safe right before the action, i.e. after the actions preceding it.
     * @returns The calldata of the action.
     */
    encodeOwnerAction = (
        action: SafeOwnerAction,
        ownersBefore: string[],
    ): Hex => {
        const { type } = action;

        switch (type) {
            case SafeActionType.ADD_OWNER: {
                const owner = this.getAddressParameter(action, 'owner');
                const threshold = this.getThresholdParameter(action);
                invariant(
                    owner != null && threshold != null,
                    'safeOwnerActionUtils: add owner action is not complete.',
                );

                return encodeFunctionData({
                    abi: [addOwnerWithThresholdAbi],
                    args: [owner, BigInt(threshold)],
                });
            }
            case SafeActionType.REMOVE_OWNER: {
                const owner = this.getAddressParameter(action, 'owner');
                const threshold = this.getThresholdParameter(action);
                invariant(
                    owner != null && threshold != null,
                    'safeOwnerActionUtils: remove owner action is not complete.',
                );
                const prevOwner = this.getPrevOwner(ownersBefore, owner);

                return encodeFunctionData({
                    abi: [removeOwnerAbi],
                    args: [prevOwner as Hex, owner, BigInt(threshold)],
                });
            }
            case SafeActionType.SWAP_OWNER: {
                const oldOwner = this.getAddressParameter(action, 'oldOwner');
                const newOwner = this.getAddressParameter(action, 'newOwner');
                invariant(
                    oldOwner != null && newOwner != null,
                    'safeOwnerActionUtils: swap owner action is not complete.',
                );
                const prevOwner = this.getPrevOwner(ownersBefore, oldOwner);

                return encodeFunctionData({
                    abi: [swapOwnerAbi],
                    args: [prevOwner as Hex, oldOwner, newOwner],
                });
            }
            default:
                throw new Error(
                    `safeOwnerActionUtils: ${String(type)} is not a Safe owner action.`,
                );
        }
    };

    /**
     * Applies a Safe owner action the Safe runs, as checked by `getOwnerActionError`.
     */
    private applyOwnerAction = (
        state: ISafeOwnerState,
        action: Pick<IProposalAction, 'type' | 'inputData'>,
    ): ISafeOwnerState => {
        const { owners } = state;
        const { owner, threshold, oldOwner, newOwner } =
            this.readParameters(action);

        switch (action.type) {
            case SafeActionType.ADD_OWNER:
                return owner != null && threshold != null
                    ? { owners: [owner, ...owners], threshold }
                    : state;
            case SafeActionType.REMOVE_OWNER:
                return owner != null && threshold != null
                    ? {
                          owners: owners.filter(
                              (current) =>
                                  !addressUtils.isAddressEqual(current, owner),
                          ),
                          threshold,
                      }
                    : state;
            case SafeActionType.SWAP_OWNER:
                return oldOwner != null && newOwner != null
                    ? {
                          ...state,
                          owners: owners.map((current) =>
                              addressUtils.isAddressEqual(current, oldOwner)
                                  ? newOwner
                                  : current,
                          ),
                      }
                    : state;
            default:
                return state;
        }
    };

    /**
     * Checks the threshold set by an action against the number of owners the Safe has after it.
     */
    private getThresholdError = (
        threshold: number | undefined,
        ownerCount: number,
    ): SafeOwnerActionError | undefined => {
        if (threshold == null) {
            return SafeOwnerActionError.INCOMPLETE;
        }

        return threshold > ownerCount
            ? SafeOwnerActionError.THRESHOLD_OUT_OF_RANGE
            : undefined;
    };

    /**
     * Reads a parameter by its position in the ABI of the Safe function the action calls, not by the name the action
     * gives it: the backend names the parameters of a call to a Safe `param0`, `param1`… as it cannot read the ABI
     * behind the Safe proxy. Only an action calling that function, with its parameter types in order, is read.
     */
    private getParameterValue = (
        action: Pick<IProposalAction, 'type' | 'inputData'>,
        name: string,
    ): unknown => {
        const { inputData } = action;
        const abi = Object.values(safeActionTypeAbi).find(
            (item) => item.name === inputData?.function,
        );

        if (inputData == null || abi == null) {
            return;
        }

        const { parameters } = inputData;
        const callsAbiFunction =
            parameters.length === abi.inputs.length &&
            abi.inputs.every(
                (input, index) => parameters[index].type === input.type,
            );
        const index = abi.inputs.findIndex((input) => input.name === name);

        return callsAbiFunction && index >= 0
            ? parameters[index].value
            : undefined;
    };

    private getAddressParameter = (
        action: Pick<IProposalAction, 'type' | 'inputData'>,
        name: string,
    ): Hex | undefined => {
        const value = this.getParameterValue(action, name);

        return typeof value === 'string' &&
            addressUtils.isAddress(value, { strict: true })
            ? (value as Hex)
            : undefined;
    };

    /**
     * Reads the `_threshold` parameter, set as a string by the forms and the decoder, or as a number or bigint.
     */
    private getThresholdParameter = (
        action: Pick<IProposalAction, 'type' | 'inputData'>,
    ): number | undefined => {
        const value = this.getParameterValue(action, '_threshold');

        if (
            typeof value !== 'string' &&
            typeof value !== 'number' &&
            typeof value !== 'bigint'
        ) {
            return;
        }

        const threshold = Number(value);

        return value !== '' && Number.isSafeInteger(threshold) && threshold > 0
            ? threshold
            : undefined;
    };
}

export const safeOwnerActionUtils = new SafeOwnerActionUtils();
