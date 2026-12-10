import { useCallback, useEffect } from 'react';
import type { Hex } from 'viem';
import { readContracts } from 'wagmi/actions';
import { wagmiConfig } from '@/modules/application/constants/wagmi';
import { useCreateProposalFormContext } from '@/modules/governance/components/createProposalForm';
import type {
    IPrepareProposalActionContext,
    IProposalCreateAction,
} from '@/modules/governance/dialogs/publishProposalDialog';
import { useTranslations } from '@/shared/components/translationsProvider';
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
 * preceding the action on them to get its previous owner. It throws when the Safe would reject one of these actions or
 * the action itself: the form only checks the actions shown in their basic view.
 */
export const useSafeOwnerActionPrepare = (
    params: IUseSafeOwnerActionPrepareParams,
) => {
    const { actionType, chainId } = params;

    const { t } = useTranslations();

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

            const initialState = {
                owners: [...owners],
                threshold: Number(threshold),
            };

            // Replays the actions up to this one included: every Safe owner action must be complete and valid now.
            const { invalidAction } = safeOwnerActionUtils.replayOwnerActions({
                state: initialState,
                actions: context.actions,
                safeAddress,
                endIndex: context.index + 1,
            });

            if (invalidAction != null) {
                throw new Error(
                    t(
                        `app.actions.safe.safeOwnerActionError.${invalidAction.error}`,
                        { number: invalidAction.index + 1 },
                    ),
                );
            }

            const { state: stateBefore } =
                safeOwnerActionUtils.replayOwnerActions({
                    state: initialState,
                    actions: context.actions,
                    safeAddress,
                    endIndex: context.index,
                });

            return safeOwnerActionUtils.encodeOwnerAction(
                action,
                stateBefore.owners,
            );
        },
        [chainId, t],
    );

    useEffect(() => {
        addPrepareAction(actionType, prepareAction);
    }, [addPrepareAction, actionType, prepareAction]);
};
