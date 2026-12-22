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
    /**
     * Address of the owner to remove. Only in create form.
     */
    owner?: string;
    /**
     * Threshold of the Safe after the action. Only in create form.
     */
    threshold?: number;
}
