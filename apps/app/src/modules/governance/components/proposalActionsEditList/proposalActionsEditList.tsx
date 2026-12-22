import {
    type IProposalActionsArrayControls,
    type ProposalActionComponent,
    ProposalActions,
} from '@aragon/gov-ui-kit';
import { actionViewRegistry } from '@/shared/utils/actionViewRegistry';
import { proposalActionUtils } from '../../utils/proposalActionUtils';
import { transferActionUtils } from '../../utils/transferActionUtils';
import type { IProposalActionData } from '../createProposalForm';

export interface IProposalActionsEditListProps {
    /**
     * Actions to render, merged with their watched form values.
     */
    actionsMerged: IProposalActionData[];
    /**
     * Action components keyed by action type, used to render each action.
     */
    customActionComponents: Record<
        string,
        ProposalActionComponent<IProposalActionData>
    >;
    /**
     * Chain ID of the DAO the actions target.
     */
    chainId?: number;
    /**
     * Builds the move/remove controls for the action at the given index.
     */
    getArrayControls: (
        index: number,
    ) => IProposalActionsArrayControls<IProposalActionData>;
}

const noOpActionsChange = () => undefined;

/**
 * Renders the editable list of proposal actions shared by the proposal and
 * direct-execute action editors. With no actions it renders nothing: the
 * composer's "Add action" zone stands in its place.
 */
export const ProposalActionsEditList: React.FC<
    IProposalActionsEditListProps
> = (props) => {
    const { actionsMerged, customActionComponents, chainId, getArrayControls } =
        props;

    if (actionsMerged.length === 0) {
        return null;
    }

    const expandedActions = actionsMerged
        .map((action) => action.fieldId)
        .filter((id): id is string => id != null);

    return (
        <ProposalActions.Root
            editMode={true}
            expandedActions={expandedActions}
            onExpandedActionsChange={noOpActionsChange}
        >
            <ProposalActions.Container emptyStateDescription="">
                {actionsMerged.map((formAction, index) => {
                    // A transfer is shown with the call it commits to, derived here and never written to the form.
                    const action = transferActionUtils.isTransferAction(
                        formAction,
                    )
                        ? transferActionUtils.withTransferCall(formAction)
                        : formAction;
                    const functionSelector =
                        proposalActionUtils.actionToFunctionSelector(action);

                    return (
                        <ProposalActions.Item<IProposalActionData>
                            action={action}
                            actionCount={actionsMerged.length}
                            arrayControls={getArrayControls(index)}
                            CustomComponent={
                                customActionComponents[action.type] ??
                                actionViewRegistry.getCreateComponent(
                                    action.type,
                                    functionSelector,
                                )
                            }
                            chainId={chainId}
                            editMode={true}
                            formPrefix={`actions.${index.toString()}`}
                            key={action.fieldId}
                            value={action.fieldId}
                        />
                    );
                })}
            </ProposalActions.Container>
        </ProposalActions.Root>
    );
};
