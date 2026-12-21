import { useCallback } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import type { Network } from '@/shared/api/daoService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useRunIfValid } from '@/shared/hooks/useRunIfValid';
import type { ICreateProposalFormData } from '../../components/createProposalForm';
import { GovernanceDialogId } from '../../constants/governanceDialogId';
import type {
    ISimulateActionsDialogParams,
    SimulateActionsTarget,
} from '../../dialogs/simulateActionsDialog';
import type { PrepareProposalActions } from '../usePrepareProposalActions';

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
     * Prepares the actions, from `usePrepareProposalActions` (the editor's): it reports a failure itself, shared with
     * Download.
     */
    prepare: PrepareProposalActions;
    /**
     * Called with the result of each simulation run.
     */
    onSimulated?: ISimulateActionsDialogParams['onSimulated'];
}

/**
 * The simulation of the actions of the surrounding form: checks and prepares the actions, then opens the simulate
 * dialog with the calls they commit to. `undefined` when simulation is unavailable: no target, no actions, or a network Tenderly does
 * not support.
 */
export const useSimulateActions = (
    params: IUseSimulateActionsParams,
): (() => Promise<void>) | undefined => {
    const { network, target, formId, prepare, onSimulated } = params;

    const { open } = useDialogContext();
    const { getValues } = useFormContext();
    const runIfValid = useRunIfValid();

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

            const processedActions = await prepare(actionsToSimulate);

            // The preparation failed, such as a pin to IPFS: the step says so, and nothing is simulated.
            if (processedActions == null) {
                return;
            }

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
        prepare,
        network,
        formId,
        onSimulated,
        open,
    ]);

    const isAvailable =
        watchedActions.length > 0 && tenderlySupport && target != null;

    return isAvailable ? handleSimulate : undefined;
};
