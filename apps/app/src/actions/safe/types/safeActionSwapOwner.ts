import type { ICompositeAddress, IProposalAction } from '@aragon/gov-ui-kit';
import type { SafeActionType } from './enum/safeActionType';

/**
 * Replaces an owner of the Safe with a new one, keeping the threshold. Its parameters are read from `inputData`.
 */
export interface ISafeActionSwapOwner extends Omit<IProposalAction, 'type'> {
    /**
     * The type of the proposal action.
     */
    type: SafeActionType.SWAP_OWNER;
    /**
     * Address of the owner to replace. Only in create form.
     */
    oldOwner?: string;
    /**
     * Owner replacing the old one. Only in create form.
     */
    newOwner?: ICompositeAddress;
}
