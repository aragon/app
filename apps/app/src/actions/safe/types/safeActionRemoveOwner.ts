import type { IProposalAction } from '@aragon/gov-ui-kit';
import type { SafeActionType } from './enum/safeActionType';

/**
 * Removes an owner from the Safe and sets its threshold. Its parameters are read from `inputData`.
 */
export interface ISafeActionRemoveOwner extends Omit<IProposalAction, 'type'> {
    /**
     * The type of the proposal action.
     */
    type: SafeActionType.REMOVE_OWNER;
}
