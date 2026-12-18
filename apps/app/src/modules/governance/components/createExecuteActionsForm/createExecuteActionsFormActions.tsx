import type { IProposalActionsEditorState } from '../../hooks/useProposalActionsEditor';
import { ProposalActionsEditor } from '../proposalActionsEditor';

export interface ICreateExecuteActionsFormActionsProps {
    /**
     * ID of the DAO to execute actions on.
     */
    daoId: string;
    /**
     * The actions to edit, from `useProposalActionsEditor`; the wizard step offers their More menu in its footer.
     */
    editor: IProposalActionsEditorState;
}

export const CreateExecuteActionsFormActions: React.FC<
    ICreateExecuteActionsFormActionsProps
> = (props) => {
    const { daoId, editor } = props;

    return (
        <ProposalActionsEditor
            daoId={daoId}
            editor={editor}
            showMoreMenu={false}
        />
    );
};
