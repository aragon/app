import { useCallback, useEffect } from 'react';
import type { Hex } from 'viem';
import { readContract } from 'wagmi/actions';
import { wagmiConfig } from '@/modules/application/constants/wagmi';
import { useCreateProposalFormContext } from '@/modules/governance/components/createProposalForm';
import type { IPrepareProposalActionContext } from '@/modules/governance/dialogs/publishProposalDialog';
import { useTranslations } from '@/shared/components/translationsProvider';
import { getOwnersAbi } from '../../constants/safeOwnerManagerAbi';
import type { SafeActionType } from '../../types/enum/safeActionType';
import { SafeOwnerActionError } from '../../types/enum/safeOwnerActionError';
import type { SafeOwnerAction } from '../../types/safeOwnerAction';
import { safeOwnerActionUtils } from '../../utils/safeOwnerActionUtils';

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

/**
 * Registers the function preparing the calldata of a Safe owner action. It reads the owners of the Safe when the
 * transaction is prepared, as they may have changed since the action was composed, and replays the Safe owner actions
 * preceding the action on them to get its previous owner. It throws when the Safe would reject one of these actions or
 * the action itself: the form only checks the actions shown in their basic view. It also throws when an earlier action
 * changes the Safe's owners in another way (e.g. an imported action), as the owners it leaves are unknown.
 */
export const useSafeOwnerActionPrepare = (
    params: IUseSafeOwnerActionPrepareParams,
) => {
    const { actionType, chainId } = params;

    const { t } = useTranslations();

    const { addPrepareAction } =
        useCreateProposalFormContext<SafeOwnerAction>();

    const prepareAction = useCallback(
        async (
            action: SafeOwnerAction,
            context: IPrepareProposalActionContext<SafeOwnerAction>,
        ) => {
            const safeAddress = action.to as Hex;
            const owners = await readContract(wagmiConfig, {
                chainId,
                address: safeAddress,
                abi: [getOwnersAbi],
                functionName: 'getOwners',
            });

            const { index, actions } = context;

            const untrackedIndex = actions
                .slice(0, index)
                .findIndex((current) =>
                    safeOwnerActionUtils.isUntrackedOwnerCall(
                        current,
                        safeAddress,
                    ),
                );

            // Replays the actions preceding this one: each must be complete and valid on the owners the previous ones leave.
            const { state, invalidAction } =
                safeOwnerActionUtils.replayOwnerActions({
                    state: { owners: [...owners], threshold: 0 },
                    actions,
                    safeAddress,
                    endIndex: index,
                });

            // The replay cannot follow an untracked owner call, so an invalid action after it may only be a result of it.
            const isUntrackedFirst =
                untrackedIndex >= 0 &&
                (invalidAction == null || untrackedIndex < invalidAction.index);

            const error = isUntrackedFirst
                ? {
                      index: untrackedIndex,
                      error: SafeOwnerActionError.UNTRACKED_OWNER_CALL,
                  }
                : (invalidAction ?? {
                      index,
                      error: safeOwnerActionUtils.getOwnerActionError(
                          action,
                          state,
                          safeAddress,
                      ),
                  });

            if (error.error != null) {
                throw new Error(
                    t(`app.actions.safe.safeOwnerActionError.${error.error}`, {
                        number: error.index + 1,
                    }),
                );
            }

            return safeOwnerActionUtils.encodeOwnerAction(action, state.owners);
        },
        [chainId, t],
    );

    useEffect(() => {
        addPrepareAction(actionType, prepareAction);
    }, [addPrepareAction, actionType, prepareAction]);
};
