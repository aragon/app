import {
    AlertInline,
    invariant,
    type ProposalActionComponent,
} from '@aragon/gov-ui-kit';
import type { IAllowedAction } from '@/modules/governance/api/executeSelectorsService';
import {
    type Network,
    useAllDaoPermissions,
    useDao,
} from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import {
    type IProposalActionsEditorState,
    useProposalActionsEditor,
} from '../../hooks/useProposalActionsEditor';
import {
    ActionComposer,
    actionComposerUtils,
    type IActionComposerAccountActions,
} from '../actionComposer';
import type { IProposalActionData } from '../createProposalForm';
import { coreCustomActionComponents } from '../createProposalForm';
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
     * ID of the DAO the actions are composed for. When omitted the editor runs outside DAO context, so
     * no DAO-, plugin- or permission-specific actions are offered. Either `daoId` or `network` must be set.
     */
    daoId?: string;
    /**
     * Network the actions are composed for. Falls back to the DAO network when `daoId` is set.
     */
    network?: Network;
    /**
     * Action types to hide from the action composer, e.g. to stop an action from being nested into itself.
     */
    excludeActionTypes?: string[];
    /**
     * Address of the account the actions are executed from outside DAO context, e.g. a Safe. Offers the transfer
     * action from this account and connects WalletConnect dApps to it. In DAO context the DAO is that account.
     */
    accountAddress?: string;
    /**
     * Actions of the account the actions are executed from outside DAO context, e.g. the owner actions of a Safe:
     * offered by the composer and rendered with their own components.
     */
    accountActions?: IActionComposerAccountActions;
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
        daoId,
        network,
        excludeActionTypes,
        accountAddress,
        accountActions,
        allowedActions,
        initialOnlyShowAuthorizedActions,
    } = props;

    invariant(
        daoId != null || network != null,
        'ProposalActionsEditor: either daoId or network must be set.',
    );

    const { t } = useTranslations();
    const { data: dao } = useDao(
        { urlParams: { id: daoId ?? '' } },
        { enabled: daoId != null },
    );
    const { chainId } = useDaoChain({ daoId, network });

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

    const { pluginComponents } = actionComposerUtils.getDaoPluginActions(
        dao,
        t,
    );
    const { components: permissionActionComponents } =
        actionComposerUtils.getDaoPermissionActions({
            t,
            permissions: daoPermissions,
        });

    const customActionComponents: Record<
        string,
        ProposalActionComponent<IProposalActionData>
    > = {
        ...coreCustomActionComponents,
        ...pluginComponents,
        ...permissionActionComponents,
        ...accountActions?.components,
    };

    // In DAO context the composer needs the DAO to build its plugin and permission actions, outside of
    // it there is nothing to wait for.
    const showActionComposer = daoId == null || dao != null;
    const hasActions = actionsMerged.length > 0;

    return (
        // The composer's zone is the list's next item, at the cards' gap.
        <div className="flex flex-col gap-related">
            <ProposalActionsEditList
                actionsMerged={actionsMerged}
                chainId={chainId}
                customActionComponents={customActionComponents}
                getArrayControls={getArrayControls}
            />
            {showActionComposer ? (
                <ActionComposer
                    accountActions={accountActions}
                    accountAddress={accountAddress}
                    allowedActions={allowedActions}
                    daoId={daoId}
                    daoPermissions={daoPermissions}
                    excludeActionTypes={excludeActionTypes}
                    hasActions={hasActions}
                    hasPinErrors={hasPinErrors}
                    initialOnlyShowAuthorizedActions={
                        initialOnlyShowAuthorizedActions
                    }
                    isPinning={isPinning}
                    network={network}
                    onAddAction={handleAddAction}
                    onDownloadActions={
                        showMoreMenu ? handleDownloadActions : undefined
                    }
                    onRemoveAllActions={
                        showMoreMenu ? handleRemoveAllActions : undefined
                    }
                />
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
