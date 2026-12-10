import { useCallback, useEffect } from 'react';
import type { Hex } from 'viem';
import { readContracts } from 'wagmi/actions';
import { wagmiConfig } from '@/modules/application/constants/wagmi';
import { useCreateProposalFormContext } from '@/modules/governance/components/createProposalForm';
import type {
    IPrepareProposalActionContext,
    IProposalCreateAction,
} from '@/modules/governance/dialogs/publishProposalDialog';
import {
    getOwnersAbi,
    getThresholdAbi,
} from '../../constants/safeOwnerManagerAbi';
import type { SafeActionType } from '../../types/enum/safeActionType';
import {
    type ISafeOwnerActionInput,
    safeOwnerActionUtils,
} from '../../utils/safeOwnerActionUtils';

export interface IUseSafeOwnerActionPrepareParams {
    /**
     * Type of the Safe owner action to prepare.
     */
    actionType: SafeActionType;
    /**
     * Chain ID of the Safe.
     */
    chainId: number;
}

type SafeOwnerPrepareAction = IProposalCreateAction & ISafeOwnerActionInput;

/**
 * Registers the function preparing the calldata of a Safe owner action. It reads the owners of the Safe when the
 * transaction is prepared, as they may have changed since the action was composed, and replays the Safe owner actions
 * preceding the action on them to get its previous owner.
 */
export const useSafeOwnerActionPrepare = (
    params: IUseSafeOwnerActionPrepareParams,
) => {
    const { actionType, chainId } = params;

    const { addPrepareAction } =
        useCreateProposalFormContext<SafeOwnerPrepareAction>();

    const prepareAction = useCallback(
        async (
            action: SafeOwnerPrepareAction,
            context: IPrepareProposalActionContext<SafeOwnerPrepareAction>,
        ) => {
            const safeAddress = action.to as Hex;
            const [owners, threshold] = await readContracts(wagmiConfig, {
                allowFailure: false,
                contracts: [
                    {
                        chainId,
                        address: safeAddress,
                        abi: [getOwnersAbi],
                        functionName: 'getOwners',
                    },
                    {
                        chainId,
                        address: safeAddress,
                        abi: [getThresholdAbi],
                        functionName: 'getThreshold',
                    },
                ],
            });

            const { owners: ownersBefore } =
                safeOwnerActionUtils.getStateBefore(
                    { owners: [...owners], threshold: Number(threshold) },
                    context.actions,
                    context.index,
                );

            return safeOwnerActionUtils.encodeOwnerAction(action, ownersBefore);
        },
        [chainId],
    );

    useEffect(() => {
        addPrepareAction(actionType, prepareAction);
    }, [addPrepareAction, actionType, prepareAction]);
};
