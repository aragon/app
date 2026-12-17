import { useDownloadProposalActions } from '../useDownloadProposalActions';
import { useProposalActionsField } from '../useProposalActionsField';

export interface IUseProposalActionsEditorParams {
    /**
     * ID of the DAO the actions are composed for, none outside DAO context.
     */
    daoId?: string;
}

/**
 * The one instance of the actions of the surrounding form that an editor works on: the list and its controls, and
 * their download. Called by the component holding the editor, so that it can also offer the editor's tools elsewhere,
 * such as in its wizard footer, without a second field array on `actions`.
 */
export const useProposalActionsEditor = (
    params: IUseProposalActionsEditorParams = {},
) => {
    const { daoId } = params;

    const actionsField = useProposalActionsField();
    const download = useDownloadProposalActions({ daoId });

    return { ...actionsField, ...download };
};

export type IProposalActionsEditorState = ReturnType<
    typeof useProposalActionsEditor
>;
