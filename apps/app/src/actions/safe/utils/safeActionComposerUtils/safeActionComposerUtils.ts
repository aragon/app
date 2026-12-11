import { IconType } from '@aragon/gov-ui-kit';
import type {
    IActionComposerAccountActions,
    IActionComposerInputItem,
} from '@/modules/governance/components/actionComposer';
import type { TranslationFunction } from '@/shared/components/translationsProvider';
import { SafeAddOwnerActionCreate } from '../../components/safeAddOwnerActionCreate';
import { SafeRemoveOwnerActionCreate } from '../../components/safeRemoveOwnerActionCreate';
import { SafeSwapOwnerActionCreate } from '../../components/safeSwapOwnerActionCreate';
import { safeActionTypeAbi } from '../../constants/safeActionTypeAbi';
import { SafeActionType } from '../../types/enum/safeActionType';

export interface IGetSafeActionsParams {
    /**
     * Address of the Safe the actions are composed for.
     */
    safeAddress: string;
    /**
     * Translation function.
     */
    t: TranslationFunction;
}

const translationKey = 'app.actions.safe.composer';

const safeActionItems = [
    {
        type: SafeActionType.ADD_OWNER,
        name: 'addOwnerActionName',
        icon: IconType.PLUS,
    },
    {
        type: SafeActionType.REMOVE_OWNER,
        name: 'removeOwnerActionName',
        icon: IconType.MINUS,
    },
    {
        type: SafeActionType.SWAP_OWNER,
        name: 'swapOwnerActionName',
        icon: IconType.RELOAD,
    },
] as const;

class SafeActionComposerUtils {
    /**
     * Returns the actions the action composer offers for a Safe: one "Safe" group, with its owner
     * actions, and the components editing them.
     * @param params - Safe the actions are composed for and translation function.
     * @returns Composer items, group and components of the Safe actions.
     */
    getActions = (
        params: IGetSafeActionsParams,
    ): IActionComposerAccountActions => {
        const { safeAddress, t } = params;

        // The group header shows the Safe's address, resolved to its name, next to the fixed group name.
        const group = {
            id: safeAddress,
            name: t(`${translationKey}.groupName`),
            address: safeAddress,
            indexData: [safeAddress],
        };

        const items = safeActionItems.map(({ type, name, icon }) =>
            this.buildItem({
                type,
                name: t(`${translationKey}.${name}`),
                icon,
                safeAddress,
            }),
        );

        const components = {
            [SafeActionType.ADD_OWNER]: SafeAddOwnerActionCreate,
            [SafeActionType.REMOVE_OWNER]: SafeRemoveOwnerActionCreate,
            [SafeActionType.SWAP_OWNER]: SafeSwapOwnerActionCreate,
        };

        return { groups: [group], items, components };
    };

    private buildItem = (params: {
        type: SafeActionType;
        name: string;
        icon: IconType;
        safeAddress: string;
    }): IActionComposerInputItem => {
        const { type, name, icon, safeAddress } = params;
        const abi = safeActionTypeAbi[type];

        // A Safe only changes its owners from a call to itself, so the action is sent from and to the Safe.
        return {
            id: `${safeAddress}-${type}`,
            name,
            icon,
            groupId: safeAddress,
            defaultValue: {
                type,
                from: safeAddress,
                to: safeAddress,
                data: '',
                value: '0',
                inputData: {
                    function: abi.name,
                    contract: 'Safe',
                    stateMutability: abi.stateMutability,
                    parameters: abi.inputs.map(({ name, type }) => ({
                        name,
                        type,
                        value: '',
                    })),
                },
            },
        };
    };
}

export const safeActionComposerUtils = new SafeActionComposerUtils();
