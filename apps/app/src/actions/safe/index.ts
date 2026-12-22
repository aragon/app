import { toFunctionSelector } from 'viem';
import { actionViewRegistry } from '@/shared/utils/actionViewRegistry';
import { SafeChangeOwnerActionDetails } from './components/safeChangeOwnerActionDetails';
import { SafeSwapOwnerActionDetails } from './components/safeSwapOwnerActionDetails';
import { safeActionTypeAbi } from './constants/safeActionTypeAbi';
import { SafeActionType } from './types/enum/safeActionType';

export {
    type IUseSafeComposerAccountParams,
    useSafeComposerAccount,
} from './hooks/useSafeComposerAccount';
export {
    type IGetSafeActionsParams,
    safeActionComposerUtils,
} from './utils/safeActionComposerUtils';

/**
 * Registers the read views of the Safe owner actions, matched by the function they call. They need no DAO: a Safe
 * transaction has none. Their create components are offered by the Safe composer only (`safeActionComposerUtils`), so
 * they are not registered here.
 */
export const initSafeActionViews = () => {
    const views = [
        {
            type: SafeActionType.ADD_OWNER,
            component: SafeChangeOwnerActionDetails,
        },
        {
            type: SafeActionType.REMOVE_OWNER,
            component: SafeChangeOwnerActionDetails,
        },
        {
            type: SafeActionType.SWAP_OWNER,
            component: SafeSwapOwnerActionDetails,
        },
    ];

    for (const { type, component } of views) {
        actionViewRegistry.register({
            actionType: type,
            functionSelector: toFunctionSelector(safeActionTypeAbi[type]),
            componentDetails: component,
            isDaoIndependent: true,
        });
    }
};
