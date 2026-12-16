import { SafeActionType } from '../types/enum/safeActionType';
import {
    addOwnerWithThresholdAbi,
    removeOwnerAbi,
    swapOwnerAbi,
} from './safeOwnerManagerAbi';

/**
 * Function of the Safe each Safe owner action calls.
 */
export const safeActionTypeAbi = {
    [SafeActionType.ADD_OWNER]: addOwnerWithThresholdAbi,
    [SafeActionType.REMOVE_OWNER]: removeOwnerAbi,
    [SafeActionType.SWAP_OWNER]: swapOwnerAbi,
} as const;
