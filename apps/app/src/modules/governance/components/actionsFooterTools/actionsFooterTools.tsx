import { Button } from '@aragon/gov-ui-kit';
import type { IProposalActionsEditorState } from '../../hooks/useProposalActionsEditor';
import { ActionsMoreMenu } from '../actionsMoreMenu';

export interface IActionsFooterToolsProps {
    /**
     * The actions of the step, shared with its editor.
     */
    editor: IProposalActionsEditorState;
    /**
     * Simulates the actions, from `useSimulateActions`; no Simulate button when undefined.
     */
    simulate?: () => Promise<void>;
    /**
     * Label of the Simulate button.
     */
    simulateLabel: string;
}

/**
 * The tools of an actions step footer, left of its own button: More (download, remove all), once there are actions,
 * and Simulate, where the actions can be simulated.
 */
export const ActionsFooterTools: React.FC<IActionsFooterToolsProps> = (
    props,
) => {
    const { editor, simulate, simulateLabel } = props;
    const {
        actionsMerged,
        isPinning,
        hasPinErrors,
        handleDownloadActions,
        handleRemoveAllActions,
    } = editor;

    return (
        <>
            {actionsMerged.length > 0 && (
                <ActionsMoreMenu
                    hasPinErrors={hasPinErrors}
                    isPinning={isPinning}
                    onDownloadActions={handleDownloadActions}
                    onRemoveAllActions={handleRemoveAllActions}
                    size="lg"
                />
            )}
            {simulate != null && (
                <Button
                    onClick={() => void simulate()}
                    size="lg"
                    variant="secondary"
                >
                    {simulateLabel}
                </Button>
            )}
        </>
    );
};
