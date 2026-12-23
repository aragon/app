import { addressUtils } from '@aragon/gov-ui-kit';
import { useAllAllowedActions } from '@/modules/governance/api/executeSelectorsService';
import { useDao } from '@/shared/api/daoService';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { daoUtils } from '@/shared/utils/daoUtils';
import { useDaoComposerAccount } from '../../../hooks/useDaoComposerAccount';
import type { IProposalActionsEditorState } from '../../../hooks/useProposalActionsEditor';
import { ProposalActionsEditor } from '../../proposalActionsEditor';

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

    const { account, isError: hasAccountError } = useDaoComposerAccount({
        daoId: targetDaoId,
        hostDao: dao,
    });

    const { chainId } = useDaoChain({ daoId });
    const { data: allowedActions, error: allowedActionsError } =
        useAllAllowedActions(
            { urlParams: { network: dao!.network, pluginAddress }, chainId },
            { enabled: hasConditionalPermissions },
        );

    return (
        <ProposalActionsEditor
            account={account}
            allowedActions={allowedActions}
            editor={editor}
            hasLoadError={hasAccountError || allowedActionsError != null}
            isLoadingAllowedActions={
                hasConditionalPermissions && allowedActions == null
            }
            showMoreMenu={false}
        />
    );
};
