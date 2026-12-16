import { useEffect } from 'react';
import { useFormContext } from 'react-hook-form';
import { safeActionTypeAbi } from '../../constants/safeActionTypeAbi';
import { SafeActionType } from '../../types/enum/safeActionType';
import { safeOwnerActionUtils } from '../../utils/safeOwnerActionUtils';

export interface IUseSafeOwnerActionInputDataParams {
    /**
     * Name of the action in the form, e.g. `actions.[0]`.
     */
    fieldPrefix: string;
    /**
     * Type of the Safe owner action.
     */
    actionType: SafeActionType;
    /**
     * Owners of the Safe when the action runs, undefined while loading.
     */
    ownersBefore?: string[];
    /**
     * Owner added or removed by the action.
     */
    owner?: string;
    /**
     * Threshold of the Safe after the action.
     */
    threshold?: number;
    /**
     * Owner replaced by the action.
     */
    oldOwner?: string;
    /**
     * Owner replacing the old one.
     */
    newOwner?: string;
}

/**
 * Keeps the parameters in `inputData` of a Safe owner action in step with its form fields: the decoded view shows
 * them, and the actions after it read them to know the owners they start from. The previous owner is the one the owners
 * give when the action is composed: the action is encoded again with the current owners when the transaction is
 * prepared.
 */
export const useSafeOwnerActionInputData = (
    params: IUseSafeOwnerActionInputDataParams,
) => {
    const {
        fieldPrefix,
        actionType,
        ownersBefore,
        owner,
        threshold,
        oldOwner,
        newOwner,
    } = params;

    const { setValue } = useFormContext();

    // Only a removed or swapped owner has a previous owner, an added owner goes first in the list.
    const listedOwner =
        actionType === SafeActionType.SWAP_OWNER
            ? oldOwner
            : actionType === SafeActionType.REMOVE_OWNER
              ? owner
              : undefined;
    const prevOwner =
        ownersBefore != null &&
        listedOwner != null &&
        safeOwnerActionUtils.isOwner(ownersBefore, listedOwner)
            ? safeOwnerActionUtils.getPrevOwner(ownersBefore, listedOwner)
            : '';

    useEffect(() => {
        const values: Record<string, string | undefined> = {
            prevOwner,
            owner,
            _threshold: threshold?.toString(),
            oldOwner,
            newOwner,
        };
        const parameters = safeActionTypeAbi[actionType].inputs.map(
            ({ name, type }) => ({ name, type, value: values[name] ?? '' }),
        );

        setValue(`${fieldPrefix}.inputData.parameters`, parameters);
    }, [
        setValue,
        fieldPrefix,
        actionType,
        prevOwner,
        owner,
        threshold,
        oldOwner,
        newOwner,
    ]);
};
