import {
    type IProposalActionsArrayControls,
    ProposalActions,
} from '@aragon/gov-ui-kit';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { actionViewRegistry } from '@/shared/utils/actionViewRegistry';
import { proposalActionUtils } from '../../utils/proposalActionUtils';
import { transferActionUtils } from '../../utils/transferActionUtils';
import type {
    IActionComposerAccount,
    IActionComposerAccountActions,
} from '../actionComposer';
import type { IProposalActionData } from '../createProposalForm';
import { coreCustomActionComponents } from '../createProposalForm/createProposalFormActions/coreCustomActionComponents';

export interface IProposalActionsEditListProps {
    /**
     * Actions to render, merged with their watched form values.
     */
    actionsMerged: IProposalActionData[];
    /**
     * Account the actions are composed for: it provides the components editing them and their network.
     */
    account: IActionComposerAccount;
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
    const { actionsMerged, account, getArrayControls } = props;

    if (actionsMerged.length === 0) {
        return null;
    }

    const { id: chainId } = networkDefinitions[account.network];
    const customActionComponents: IActionComposerAccountActions['components'] =
        { ...coreCustomActionComponents, ...account.actions.components };
    // With no resolver the account has no DAO, and a form reading one would crash.
    const resolveCreateComponent =
        account.resolveCreateComponent ??
        actionViewRegistry.getDaoIndependentCreateComponent;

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
                                resolveCreateComponent(functionSelector)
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
