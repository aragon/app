import type { IProposalAction } from '@aragon/gov-ui-kit';
import type { SafeActionType } from './enum/safeActionType';

/**
 * Adds an owner to the Safe and sets its threshold. Its parameters are read from `inputData`.
 */
export interface ISafeActionAddOwner extends Omit<IProposalAction, 'type'> {
    /**
     * The type of the proposal action.
     */
    type: SafeActionType.ADD_OWNER;
}
