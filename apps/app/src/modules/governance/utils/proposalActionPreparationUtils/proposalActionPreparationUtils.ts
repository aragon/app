import type { Hex } from 'viem';
import type {
    IProposalCreateAction,
    PrepareProposalActionMap,
} from '../../dialogs/publishProposalDialog';
import {
    type ITransferActionData,
    transferActionUtils,
} from '../transferActionUtils';

export interface IPrepareActionsParams<
    TAction extends IProposalCreateAction = IProposalCreateAction,
> {
    /**
     * List of actions of the proposal.
     */
    actions: TAction[];
    /**
     * Partial map of action-type and prepare-action function.
     */
    prepareActions?: PrepareProposalActionMap<TAction>;
}

class ProposalActionPreparationUtils {
    /**
     * Turns the actions of the form into the calls they commit to, before publish, execute, simulate and download.
     * A transfer is built from what the user picked (`transferActionUtils.buildTransferCall`); any other action keeps
     * its `to` and `value` and gets its `data` from the prepare function registered for its type, if any.
     */
    prepareActions = async <
        TAction extends IProposalCreateAction = IProposalCreateAction,
    >(
        params: IPrepareActionsParams<TAction>,
    ) => {
        const { actions, prepareActions } = params;

        const prepareActionDataPromises = actions.map(async (action, index) => {
            const prepareFunction = action.type
                ? prepareActions?.[action.type]
                : undefined;
            const actionData = await (prepareFunction != null
                ? prepareFunction(action, { actions, index })
                : action.data);

            return actionData;
        });

        const resolvedActionDataPromises = (await Promise.all(
            prepareActionDataPromises,
        )) as Hex[];

        const processedActions = actions.map((action, index) => {
            const preparedAction = {
                ...action,
                data: resolvedActionDataPromises[index],
            };
            const transferCall = this.buildTransferCall(action);

            return transferCall == null
                ? preparedAction
                : { ...preparedAction, ...transferCall };
        });

        return processedActions;
    };

    // The call of a transfer action, built at commit. The rules of its card (token, recipient, amount, token details)
    // refuse an incomplete transfer first, so this is reached only for a transfer whose card never rendered, its fields
    // never registered or checked: actions handed to publish, execute or the Safe dialog without going through the
    // actions step. It fails closed: nothing is signed.
    private buildTransferCall = (action: IProposalCreateAction) => {
        if (!transferActionUtils.isTransferAction(action)) {
            return undefined;
        }

        const call = transferActionUtils.buildTransferCall(
            action as unknown as ITransferActionData,
        );

        if (call == null) {
            throw new Error(
                'ProposalActionPreparationUtils: the transfer is incomplete, its call cannot be built.',
            );
        }

        return { ...call, data: call.data as Hex };
    };
}

export const proposalActionPreparationUtils =
    new ProposalActionPreparationUtils();
