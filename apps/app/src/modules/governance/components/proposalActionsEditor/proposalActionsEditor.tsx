import { AlertInline, invariant } from '@aragon/gov-ui-kit';
import type { IAllowedAction } from '@/modules/governance/api/executeSelectorsService';
import {
    type Network,
    useAllDaoPermissions,
    useDao,
} from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import {
    type IProposalActionsEditorState,
    useProposalActionsEditor,
} from '../../hooks/useProposalActionsEditor';
import { daoActionComposerUtils } from '../../utils/daoActionComposerUtils';
import { ActionComposer, type IActionComposerAccount } from '../actionComposer';
import { ProposalActionsEditList } from '../proposalActionsEditList';

export interface IProposalActionsEditorProps {
    /**
     * The actions to edit, from `useProposalActionsEditor` called by the parent so that it can offer the editor's
     * tools elsewhere too. The editor makes its own when left out.
     */
    editor?: IProposalActionsEditorState;
    /**
     * Shows the More menu (download, remove all) under the actions. Turn it off where the parent offers it, such as
     * in its wizard footer.
     * @default true
     */
    showMoreMenu?: boolean;
    /**
     * Account the actions are composed for, e.g. a Safe. One of `account`, `daoId` or `network` must be set, read in
     * this order.
     */
    account?: IActionComposerAccount;
    /**
     * ID of the DAO the actions are composed for: the editor builds its account.
     */
    daoId?: string;
    /**
     * Network the actions are composed for when nothing else is known of their account, such as the actions forwarded
     * to another chain: no action of an account is offered.
     */
    network?: Network;
    /**
     * Action types to hide from the action composer, e.g. to stop an action from being nested into itself.
     */
    excludeActionTypes?: string[];
    /**
     * Actions the composer restricts its offering to. Leave undefined to offer every action.
     */
    allowedActions?: IAllowedAction[];
    /**
     * Initial state of the composer's authorized-actions switch, read on mount only. Restricts
     * nothing on its own - `allowedActions` does that. Leave undefined to keep the composer's own
     * default of `allowedActions != null`.
     */
    initialOnlyShowAuthorizedActions?: boolean;
}

/**
 * Pairs the editable action list with the action composer on the actions of `editor`, the `actions` field of the
 * surrounding form. Must be rendered inside a form context holding an `actions` array and a
 * `CreateProposalFormProvider`.
 */
export const ProposalActionsEditor: React.FC<IProposalActionsEditorProps> = (
    props,
) =>
    props.editor == null ? (
        <ProposalActionsEditorWithOwnState {...props} />
    ) : (
        <ProposalActionsEditorContent {...props} editor={props.editor} />
    );

const ProposalActionsEditorWithOwnState: React.FC<
    IProposalActionsEditorProps
> = (props) => {
    const editor = useProposalActionsEditor({ daoId: props.daoId });

    return <ProposalActionsEditorContent {...props} editor={editor} />;
};

const ProposalActionsEditorContent: React.FC<
    IProposalActionsEditorProps & { editor: IProposalActionsEditorState }
> = (props) => {
    const {
        editor,
        showMoreMenu = true,
        account: accountProp,
        daoId,
        network,
        excludeActionTypes,
        allowedActions,
        initialOnlyShowAuthorizedActions,
    } = props;

    invariant(
        accountProp != null || daoId != null || network != null,
        'ProposalActionsEditor: either account, daoId or network must be set.',
    );

    const { t } = useTranslations();
    const { data: dao } = useDao(
        { urlParams: { id: daoId ?? '' } },
        { enabled: daoId != null },
    );

    const {
        actionsMerged,
        handleAddAction,
        handleRemoveAllActions,
        getArrayControls,
        isPinning,
        hasPinErrors,
        handleDownloadActions,
    } = editor;

    const { data: daoPermissions } = useAllDaoPermissions(
        {
            urlParams: {
                network: dao?.network as Network,
                daoAddress: dao?.address ?? '',
            },
        },
        { enabled: dao != null },
    );

    // Undefined until the DAO is loaded: its actions and their forms are built from it.
    const getAccount = (): IActionComposerAccount | undefined => {
        if (accountProp != null) {
            return accountProp;
        }

        if (daoId != null) {
            return dao == null
                ? undefined
                : daoActionComposerUtils.getAccount({
                      daoId,
                      dao,
                      permissions: daoPermissions,
                      t,
                  });
        }

        return {
            network: network as Network,
            actions: { items: [], groups: [], components: {} },
        };
    };
    const account = getAccount();

    const hasActions = actionsMerged.length > 0;

    return (
        // The composer's zone is the list's next item, at the cards' gap.
        <div className="flex flex-col gap-related">
            {account != null ? (
                <>
                    <ProposalActionsEditList
                        account={account}
                        actionsMerged={actionsMerged}
                        getArrayControls={getArrayControls}
                    />
                    <ActionComposer
                        account={account}
                        allowedActions={allowedActions}
                        excludeActionTypes={excludeActionTypes}
                        hasActions={hasActions}
                        hasPinErrors={hasPinErrors}
                        initialOnlyShowAuthorizedActions={
                            initialOnlyShowAuthorizedActions
                        }
                        isPinning={isPinning}
                        onAddAction={handleAddAction}
                        onDownloadActions={
                            showMoreMenu ? handleDownloadActions : undefined
                        }
                        onRemoveAllActions={
                            showMoreMenu ? handleRemoveAllActions : undefined
                        }
                    />
                </>
            ) : (
                <p className="text-accent-primary">
                    {t('app.governance.createProposalForm.actions.loading')}
                </p>
            )}
            {/* The last Download or Simulate failed while preparing the actions, such as uploading metadata to IPFS: this
                says why nothing was downloaded or simulated. */}
            {hasPinErrors && (
                <AlertInline
                    message={t('app.governance.actionComposer.prepareError')}
                    variant="critical"
                />
            )}
        </div>
    );
};
