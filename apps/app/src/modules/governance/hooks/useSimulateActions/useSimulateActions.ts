import { useCallback } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import type { Network } from '@/shared/api/daoService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { formErrorUtils } from '@/shared/utils/formErrorUtils';
import type { ICreateProposalFormData } from '../../components/createProposalForm';
import { useCreateProposalFormContext } from '../../components/createProposalForm/createProposalFormProvider';
import { GovernanceDialogId } from '../../constants/governanceDialogId';
import type {
    ISimulateActionsDialogParams,
    SimulateActionsTarget,
} from '../../dialogs/simulateActionsDialog';
import { proposalActionPreparationUtils } from '../../utils/proposalActionPreparationUtils';

export interface IUseSimulateActionsParams {
    /**
     * Network the actions run on.
     */
    network: Network;
    /**
     * What runs the actions, which decides how they are simulated. When `undefined` (e.g. direct execution without
     * a connected wallet) there is nothing to simulate.
     */
    target?: SimulateActionsTarget;
    /**
     * ID of the wizard form, submitted to continue after the simulation.
     */
    formId: string;
    /**
     * Called with the result of each simulation run.
     */
    onSimulated?: ISimulateActionsDialogParams['onSimulated'];
}

/**
 * The simulation of the actions of the surrounding form: checks the form, then opens the simulate dialog with the
 * prepared actions. `undefined` when simulation is unavailable: no target, no actions, or a network Tenderly does
 * not support.
 */
export const useSimulateActions = (
    params: IUseSimulateActionsParams,
): (() => Promise<void>) | undefined => {
    const { network, target, formId, onSimulated } = params;

    const { open } = useDialogContext();
    const { handleSubmit, getValues } = useFormContext();
    const { prepareActions } = useCreateProposalFormContext();

    const { tenderlySupport } = networkDefinitions[network];
    const watchedActions =
        useWatch<Record<string, ICreateProposalFormData['actions']>>({
            name: 'actions',
        }) ?? [];

    const handleSimulate = useCallback(async () => {
        if (target == null) {
            return;
        }

        const simulate = async () => {
            const actionsToSimulate =
                (getValues('actions') as
                    | ICreateProposalFormData['actions']
                    | undefined) ?? [];

            const processedActions =
                await proposalActionPreparationUtils.prepareActions({
                    actions: actionsToSimulate,
                    prepareActions,
                });

            const dialogParams: ISimulateActionsDialogParams = {
                network,
                target,
                actions: processedActions,
                formId,
                onSimulated,
            };
            open(GovernanceDialogId.SIMULATE_ACTIONS, { params: dialogParams });
        };

        // Validated as a submit is, so an invalid form shows its errors and scrolls to the first one, from the errors
        // `handleSubmit` hands over (a `formState` read here would be the last render's, from before the validation).
        await handleSubmit(simulate, (errors) =>
            window.requestAnimationFrame(() =>
                formErrorUtils.focusFirstError(
                    errors,
                    document.getElementById(formId) ?? document,
                ),
            ),
        )();
    }, [
        target,
        handleSubmit,
        getValues,
        prepareActions,
        network,
        formId,
        onSimulated,
        open,
    ]);

    const isAvailable =
        watchedActions.length > 0 && tenderlySupport && target != null;

    return isAvailable ? handleSimulate : undefined;
};
