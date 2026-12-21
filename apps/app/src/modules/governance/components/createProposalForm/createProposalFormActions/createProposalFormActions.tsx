import {
    AlertInline,
    addressUtils,
    type ProposalActionComponent,
} from '@aragon/gov-ui-kit';
import { useAllAllowedActions } from '@/modules/governance/api/executeSelectorsService';
import { useAllDaoPermissions, useDao } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { daoUtils } from '@/shared/utils/daoUtils';
import type { IProposalActionsEditorState } from '../../../hooks/useProposalActionsEditor';
import { ActionComposer, actionComposerUtils } from '../../actionComposer';
import { ProposalActionsEditList } from '../../proposalActionsEditList';
import type { IProposalActionData } from '../createProposalFormDefinitions';
import { coreCustomActionComponents } from './coreCustomActionComponents';

export interface ICreateProposalFormActionsProps {
    /**
     * ID of the DAO.
     */
    daoId: string;
    /**
     * Address of the plugin to create the proposal for.
     */
    pluginAddress: string;
    /**
     * The actions to edit, from `useProposalActionsEditor`; the wizard step offers their More menu in its footer.
     */
    editor: IProposalActionsEditorState;
}

export const CreateProposalFormActions: React.FC<
    ICreateProposalFormActionsProps
> = (props) => {
    const { daoId, pluginAddress, editor } = props;

    const daoUrlParams = { id: daoId };
    const { data: dao } = useDao({ urlParams: daoUrlParams });

    const [processPlugin] = daoUtils.getDaoPlugins(dao, {
        pluginAddress,
        includeLinkedAccounts: true,
    })!;
    const hasConditionalPermissions = processPlugin.conditionAddress != null;

    // Resolve the target DAO from the plugin.
    // If the plugin has a daoAddress (linked account targeting), use it; otherwise target the parent DAO.
    const targetDaoAddress = processPlugin.daoAddress ?? dao!.address;
    const isParentTarget = addressUtils.isAddressEqual(
        targetDaoAddress,
        dao!.address,
    );
    const targetDaoId = isParentTarget
        ? daoId
        : `${dao!.network}-${targetDaoAddress}`;

    // Fetch the target DAO so that the ActionComposer has it available.
    // When targeting the parent DAO this resolves instantly from cache.
    const { data: targetDao } = useDao({ urlParams: { id: targetDaoId } });

    const { t } = useTranslations();
    const { chainId } = useDaoChain({ daoId });

    const { actionsMerged, handleAddAction, getArrayControls, hasPinErrors } =
        editor;

    const { data: allowedActions } = useAllAllowedActions(
        { urlParams: { network: dao!.network, pluginAddress }, chainId },
        { enabled: hasConditionalPermissions },
    );
    const { data: daoPermissions } = useAllDaoPermissions({
        urlParams: { network: dao!.network, daoAddress: targetDaoAddress },
    });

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
    };

    const showActionComposer =
        (!hasConditionalPermissions || allowedActions != null) &&
        targetDao != null;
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
                    allowedActions={allowedActions}
                    daoId={targetDaoId}
                    daoPermissions={daoPermissions}
                    hasActions={hasActions}
                    onAddAction={handleAddAction}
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
