import { useCallback, useState } from 'react';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import type { IProposalActionData } from '../../components/createProposalForm';
import { useCreateProposalFormContext } from '../../components/createProposalForm/createProposalFormProvider';
import type { IProposalCreateAction } from '../../dialogs/publishProposalDialog';
import { proposalActionPreparationUtils } from '../../utils/proposalActionPreparationUtils';

export interface IUsePrepareProposalActionsParams {
    /**
     * ID of the DAO the actions are composed for, for the error report. None outside DAO context.
     */
    daoId?: string;
}

/**
 * Prepares the actions of the surrounding form into the calls they commit to, for the tools of an actions step that
 * use them: Download and Simulate. Some actions need async work first, such as pinning metadata to IPFS: when it fails,
 * the error is logged and kept for the step to show, and `prepare` resolves `undefined` rather than rejecting.
 * Must be called within a `CreateProposalFormProvider`.
 */
export const usePrepareProposalActions = (
    params: IUsePrepareProposalActionsParams = {},
) => {
    const { daoId } = params;

    const { prepareActions } = useCreateProposalFormContext();

    const [isPinning, setIsPinning] = useState(false);
    const [hasPinErrors, setHasPinErrors] = useState(false);

    const prepare = useCallback(
        async (actions: IProposalActionData[]) => {
            setIsPinning(true);
            setHasPinErrors(false);

            try {
                return await proposalActionPreparationUtils.prepareActions({
                    actions: actions as IProposalCreateAction[],
                    prepareActions,
                });
            } catch (error) {
                monitoringUtils.logError(error, {
                    context: {
                        daoId,
                        message: 'Failed to prepare the proposal actions',
                    },
                });
                setHasPinErrors(true);
                return undefined;
            } finally {
                setIsPinning(false);
            }
        },
        [daoId, prepareActions],
    );

    return {
        /**
         * Whether the actions are being prepared (e.g. pinned to IPFS).
         */
        isPinning,
        /**
         * Whether the last preparation failed: the step says nothing was downloaded or simulated.
         */
        hasPinErrors,
        /**
         * Prepares the given actions; `undefined` when it failed.
         */
        prepare,
    };
};

export type PrepareProposalActions = ReturnType<
    typeof usePrepareProposalActions
>['prepare'];
