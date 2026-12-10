import {
    addressUtils,
    type IProposalActionInputData,
    invariant,
} from '@aragon/gov-ui-kit';
import { encodeFunctionData, type Hex, zeroAddress } from 'viem';
import { safeOwnerListSentinel } from '../../constants/safeOwnerListSentinel';
import {
    addOwnerWithThresholdAbi,
    removeOwnerAbi,
    swapOwnerAbi,
} from '../../constants/safeOwnerManagerAbi';
import { SafeActionType } from '../../types/enum/safeActionType';
import { SafeNewOwnerError } from '../../types/enum/safeNewOwnerError';

/**
 * Action read by the Safe owner utils: only its type and its parameters matter.
 */
export interface ISafeOwnerActionInput {
    /**
     * Type of the action. Only the Safe owner action types are read, any other action is skipped.
     */
    type?: string;
    /**
     * Function and parameters of the action, read by parameter name.
     */
    inputData?: IProposalActionInputData | null;
}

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

class SafeOwnerActionUtils {
    /**
     * Reads the parameters of a Safe owner action from its `inputData`, by name.
     * @param action - Safe owner action.
     * @returns The parameters set and valid.
     */
    getActionParameters = (
        action: ISafeOwnerActionInput,
    ): ISafeOwnerActionParameters => ({
        owner: this.getAddressParameter(action, 'owner'),
        threshold: this.getThresholdParameter(action),
        oldOwner: this.getAddressParameter(action, 'oldOwner'),
        newOwner: this.getAddressParameter(action, 'newOwner'),
    });

    /**
     * Replays the Safe owner actions on the given state, in order, as the Safe applies them: an added owner goes first
     * in the list, a removed owner is taken out and a swapped owner is replaced in place. Actions of other types and
     * actions whose parameters are not complete yet are skipped.
     * @param state - Owners and threshold before the actions.
     * @param actions - Actions to replay.
     * @returns Owners and threshold after the actions.
     */
    applyOwnerActions = (
        state: ISafeOwnerState,
        actions: ISafeOwnerActionInput[],
    ): ISafeOwnerState => actions.reduce(this.applyOwnerAction, state);

    /**
     * Returns the owners and threshold the action at the given index starts from: the given state after the Safe owner
     * actions preceding it.
     * @param state - Owners and threshold before all the actions.
     * @param actions - All the actions, in execution order.
     * @param index - Index of the action.
     * @returns Owners and threshold before the action.
     */
    getStateBefore = (
        state: ISafeOwnerState,
        actions: ISafeOwnerActionInput[],
        index: number,
    ): ISafeOwnerState =>
        this.applyOwnerActions(state, actions.slice(0, index));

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
        action: ISafeOwnerActionInput,
        ownersBefore: string[],
    ): Hex => {
        switch (action.type) {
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
                    `safeOwnerActionUtils: ${String(action.type)} is not a Safe owner action.`,
                );
        }
    };

    private applyOwnerAction = (
        state: ISafeOwnerState,
        action: ISafeOwnerActionInput,
    ): ISafeOwnerState => {
        const { owners } = state;

        switch (action.type) {
            case SafeActionType.ADD_OWNER: {
                const owner = this.getAddressParameter(action, 'owner');
                const threshold = this.getThresholdParameter(action);

                return owner != null && threshold != null
                    ? { owners: [owner, ...owners], threshold }
                    : state;
            }
            case SafeActionType.REMOVE_OWNER: {
                const owner = this.getAddressParameter(action, 'owner');
                const threshold = this.getThresholdParameter(action);

                return owner != null && threshold != null
                    ? {
                          owners: owners.filter(
                              (current) =>
                                  !addressUtils.isAddressEqual(current, owner),
                          ),
                          threshold,
                      }
                    : state;
            }
            case SafeActionType.SWAP_OWNER: {
                const oldOwner = this.getAddressParameter(action, 'oldOwner');
                const newOwner = this.getAddressParameter(action, 'newOwner');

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
            }
            default:
                return state;
        }
    };

    private getParameterValue = (
        action: ISafeOwnerActionInput,
        name: string,
    ): unknown =>
        action.inputData?.parameters.find(
            (parameter) => parameter.name === name,
        )?.value;

    private getAddressParameter = (
        action: ISafeOwnerActionInput,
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
        action: ISafeOwnerActionInput,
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
