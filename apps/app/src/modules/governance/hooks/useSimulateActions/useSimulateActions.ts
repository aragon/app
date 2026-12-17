import { useCallback } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import type { Network } from '@/shared/api/daoService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useRunIfValid } from '@/shared/hooks/useRunIfValid';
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
 * The simulation of the actions of the surrounding form: checks the actions, then opens the simulate dialog with the
 * calls they commit to. `undefined` when simulation is unavailable: no target, no actions, or a network Tenderly does
 * not support.
 */
export const useSimulateActions = (
    params: IUseSimulateActionsParams,
): (() => Promise<void>) | undefined => {
    const { network, target, formId, onSimulated } = params;

    const { open } = useDialogContext();
    const { getValues } = useFormContext();
    const runIfValid = useRunIfValid();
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

        // Simulating is not submitting: only the actions are checked.
        await runIfValid({
            fields: ['actions'],
            onValid: simulate,
            container: document.getElementById(formId) ?? document,
        });
    }, [
        target,
        runIfValid,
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
