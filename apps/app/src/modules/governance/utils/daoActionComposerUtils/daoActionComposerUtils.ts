import { IconType } from '@aragon/gov-ui-kit';
import type { IDao, IDaoPermission } from '@/shared/api/daoService';
import type { TranslationFunction } from '@/shared/components/translationsProvider';
import { actionViewRegistry } from '@/shared/utils/actionViewRegistry';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { ProposalActionType } from '../../api/governanceService';
import {
    actionComposerUtils,
    type IActionComposerAccount,
    type IActionComposerInputItem,
} from '../../components/actionComposer';
import { UpdateDaoMetadataAction } from '../../components/createProposalForm/createProposalFormActions/proposalActions/updateDaoMetadataAction';
import { UpdatePluginMetadataAction } from '../../components/createProposalForm/createProposalFormActions/proposalActions/updatePluginMetadataAction';
import { proposalActionsImportExportUtils } from '../proposalActionsImportExportUtils';

export interface IGetDaoComposerAccountParams {
    /**
     * ID of the DAO executing the actions, set on every action added.
     */
    daoId: string;
    /**
     * DAO executing the actions.
     */
    dao: IDao;
    /**
     * DAO the actions are composed in, when it is not the one executing them: the parent of a linked account. The forms
     * of its plugins are available too.
     */
    hostDao?: IDao;
    /**
     * Permissions granted to the DAO executing the actions, undefined until loaded: the actions needing one are not
     * offered yet.
     */
    permissions?: IDaoPermission[];
    /**
     * Translation function.
     */
    t: TranslationFunction;
}

class DaoActionComposerUtils {
    /**
     * Builds the account of the action composer for a DAO: its transfer and metadata actions, the actions of its
     * plugins and permissions, and the forms editing them. The forms are not filtered by permission, as the actions of
     * a draft or a file may need the form of an action that is not offered.
     */
    getAccount = (
        params: IGetDaoComposerAccountParams,
    ): IActionComposerAccount => {
        const { daoId, dao, hostDao, permissions, t } = params;

        const { items, groups } = actionComposerUtils.getDaoActions({
            dao,
            permissions,
            t,
        });
        const daoGroup = {
            id: dao.address,
            name: t('app.governance.actionComposer.nativeGroup.DAO'),
            address: dao.address,
            indexData: [dao.address],
        };

        return {
            network: dao.network,
            address: dao.address,
            actions: {
                items: [
                    actionComposerUtils.buildTransferItem(t),
                    this.buildMetadataItem(dao, t),
                    ...items,
                ],
                groups: [daoGroup, ...groups],
                components: {
                    [ProposalActionType.METADATA_UPDATE]:
                        UpdateDaoMetadataAction,
                    [ProposalActionType.METADATA_PLUGIN_UPDATE]:
                        UpdatePluginMetadataAction,
                    ...actionComposerUtils.getDaoPluginActions(hostDao, t)
                        .pluginComponents,
                    ...actionComposerUtils.getDaoPluginActions(dao, t)
                        .pluginComponents,
                    ...actionComposerUtils.getDaoPermissionActions({
                        permissions,
                        t,
                    }).components,
                },
            },
            actionDefaults: { daoId },
            normalizeDecodedActions: (actions) =>
                proposalActionsImportExportUtils.normalizeDecodedActions(
                    actions,
                    dao,
                ),
            resolveCreateComponent: (selector) =>
                actionViewRegistry.getViewBySelector(selector)?.componentCreate,
        };
    };

    private buildMetadataItem = (
        dao: IDao,
        t: TranslationFunction,
    ): IActionComposerInputItem => {
        const { avatar, address, name, description, links: resources } = dao;
        const existingMetadata = {
            avatar: { url: ipfsUtils.cidToSrc(avatar) },
            name,
            description,
            resources,
        };
        // The metadata is only typed on the action of the form editing it.
        const defaultValue = {
            type: ProposalActionType.METADATA_UPDATE,
            to: address,
            from: '',
            data: '',
            value: '0',
            existingMetadata,
            proposedMetadata: existingMetadata,
            inputData: {
                function: 'setMetadata',
                contract: 'DAO',
                parameters: [
                    {
                        name: '_metadata',
                        type: 'bytes',
                        value: '',
                        notice: 'The IPFS hash of the new metadata object',
                    },
                ],
            },
        };

        return {
            id: ProposalActionType.METADATA_UPDATE,
            name: t(
                `app.governance.actionComposer.nativeItem.${ProposalActionType.METADATA_UPDATE}`,
            ),
            icon: IconType.SETTINGS,
            groupId: address,
            defaultValue,
        };
    };
}

export const daoActionComposerUtils = new DaoActionComposerUtils();
