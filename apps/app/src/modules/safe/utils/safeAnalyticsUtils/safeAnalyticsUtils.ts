import type { IProposalCreateAction } from '@/modules/governance/dialogs/publishProposalDialog';
import type { ISimulatedActions } from '@/modules/governance/dialogs/simulateActionsDialog';
import type { ISafeExecutionOutcomeReport } from '../../hooks/useSafeTransactionExecution';
import { SafeExecutionOutcome } from '../safeExecutionOutcomeUtils';

/**
 * Result of the latest simulation of the actions a Safe transaction is created from, `not_run` when they were not
 * simulated as they are.
 */
export type SafeSimulationStatus = ISimulatedActions['status'] | 'not_run';

class SafeAnalyticsUtils {
    /**
     * Outcome of an execution that did not succeed: the onchain outcome of a failed one, the result otherwise.
     */
    getExecutionStatus = (result: ISafeExecutionOutcomeReport): string =>
        ('outcome' in result &&
        result.outcome !== SafeExecutionOutcome.EXECUTION_SUCCESS
            ? result.outcome
            : result.result
        ).toLowerCase();

    /**
     * Result of the simulation for the given actions: `not_run` unless it ran these very calls.
     */
    getSimulationStatus = (
        simulation: ISimulatedActions | undefined,
        actions: IProposalCreateAction[],
    ): SafeSimulationStatus => {
        const isSameActions =
            simulation != null &&
            simulation.actions.length === actions.length &&
            simulation.actions.every((simulated, index) =>
                this.isSameCall(simulated, actions[index]),
            );

        return isSameActions ? simulation.status : 'not_run';
    };

    private isSameCall = (
        first: IProposalCreateAction,
        second: IProposalCreateAction,
    ) =>
        first.to.toLowerCase() === second.to.toLowerCase() &&
        first.data.toLowerCase() === second.data.toLowerCase() &&
        first.value.toString() === second.value.toString();
}

export const safeAnalyticsUtils = new SafeAnalyticsUtils();
