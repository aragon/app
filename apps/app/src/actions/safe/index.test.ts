import { toFunctionSelector } from 'viem';
import { actionViewRegistry } from '@/shared/utils/actionViewRegistry';
import { SafeChangeOwnerActionDetails } from './components/safeChangeOwnerActionDetails';
import { SafeSwapOwnerActionDetails } from './components/safeSwapOwnerActionDetails';
import { safeActionTypeAbi } from './constants/safeActionTypeAbi';
import { initSafeActionViews } from './index';
import { SafeActionType } from './types/enum/safeActionType';

describe('initSafeActionViews', () => {
    beforeAll(() => {
        initSafeActionViews();
    });

    it.each([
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
    ])(
        'registers the $type details view by the function selector, for actions without a DAO',
        ({ type, component }) => {
            const selector = toFunctionSelector(safeActionTypeAbi[type]);

            expect(
                actionViewRegistry.getDaoIndependentView('Unknown', selector),
            ).toEqual(
                expect.objectContaining({
                    actionType: type,
                    componentDetails: component,
                }),
            );
            expect(actionViewRegistry.getViewBySelector(selector)).toEqual(
                expect.objectContaining({ actionType: type }),
            );
        },
    );

    it('registers no create component, keeping the create forms in the Safe composer', () => {
        for (const type of Object.values(SafeActionType)) {
            const selector = toFunctionSelector(safeActionTypeAbi[type]);

            expect(
                actionViewRegistry.getViewBySelector(selector)?.componentCreate,
            ).toBeUndefined();
        }
    });
});
