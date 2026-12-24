import { addressUtils, IconType, invariant } from '@aragon/gov-ui-kit';
import type { IDao, IDaoPermission } from '@/shared/api/daoService';
import type { IAutocompleteInputGroup } from '@/shared/components/forms/autocompleteInput';
import type { TranslationFunction } from '@/shared/components/translationsProvider';
import { actionViewRegistry } from '@/shared/utils/actionViewRegistry';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { pluginRegistryUtils } from '@/shared/utils/pluginRegistryUtils';
import { ProposalActionType } from '../../api/governanceService';
import type {
    IActionComposerAccount,
    IActionComposerInputItem,
} from '../../components/actionComposer';
import { UpdateDaoMetadataAction } from '../../components/createProposalForm/createProposalFormActions/proposalActions/updateDaoMetadataAction';
import { UpdatePluginMetadataAction } from '../../components/createProposalForm/createProposalFormActions/proposalActions/updatePluginMetadataAction';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import type {
    IActionComposerPluginData,
    IPluginActionsParams,
} from '../../types';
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

        const pluginActions = this.getPluginActions(dao, t);
        const permissionActions = this.getPermissionActions(t, permissions);

        // The host DAO only adds the forms of its plugins, already there when it executes the actions itself.
        const isExecutedByHostDao =
            hostDao == null ||
            addressUtils.isAddressEqual(hostDao.address, dao.address);
        const hostComponents = isExecutedByHostDao
            ? {}
            : this.getPluginActions(hostDao, t).components;

        // Keep only plugin actions the DAO is authorized to execute, then drop plugin groups left without any items.
        const pluginItems = this.filterItemsByPermission(
            pluginActions.items,
            dao.address,
            permissions,
        );
        const pluginGroups = this.pruneEmptyGroups(
            pluginActions.groups,
            pluginItems,
        );

        const daoGroup = {
            id: dao.address,
            name: t('app.governance.actionComposer.nativeGroup.DAO'),
            address: dao.address,
            indexData: [dao.address],
        };

        return {
            network: dao.network,
            address: dao.address,
            // No sender: the DAO of the action sends it.
            transfer: {},
            actions: {
                items: [
                    this.buildMetadataItem(dao, t),
                    ...pluginItems,
                    ...permissionActions.items,
                ],
                groups: [
                    daoGroup,
                    ...pluginGroups,
                    ...permissionActions.groups,
                ],
                components: {
                    [ProposalActionType.METADATA_UPDATE]:
                        UpdateDaoMetadataAction,
                    [ProposalActionType.METADATA_PLUGIN_UPDATE]:
                        UpdatePluginMetadataAction,
                    ...hostComponents,
                    ...pluginActions.components,
                    ...permissionActions.components,
                },
            },
            actionDefaults: { daoId },
            normalizeDecodedActions: (actions) =>
                proposalActionsImportExportUtils.normalizeDecodedActions(
                    actions,
                    dao,
                ),
        };
    };

    /**
     * Filters out plugin action items whose required OSx permission is not granted
     * to the DAO. Items without a `requiredPermissionId` are always kept.
     *
     * A required permission counts as granted when the DAO's permission list
     * contains a matching `permissionId` (case-insensitive) granted to the DAO
     * itself (`whoAddress`) on the action's target contract (`defaultValue.to`
     * as `where`). A tagged item with no resolvable target throws, as that
     * indicates a misconfigured action.
     *
     * @param items - Plugin action items to filter.
     * @param daoAddress - Address of the DAO, which must be the grantee (`who`) of the permission.
     * @param permissions - Permissions granted on the DAO, or undefined when not loaded.
     * @returns The items the DAO is authorized to execute.
     */
    private filterItemsByPermission = (
        items: IActionComposerInputItem[],
        daoAddress: string,
        permissions: IDaoPermission[] = [],
    ): IActionComposerInputItem[] => {
        return items.filter((item) => {
            const { requiredPermissionId, defaultValue } = item;

            // Items without a required permission are never permission-filtered.
            if (requiredPermissionId == null) {
                return true;
            }

            // An action that declares a required permission must have a target
            // contract to check it against — a missing `to` means the action
            // item is misconfigured.
            const where = defaultValue?.to;
            invariant(
                where != null && where !== '',
                `filterItemsByPermission: action "${item.id}" declares a requiredPermissionId but has no target address.`,
            );

            return permissions.some(
                (permission) =>
                    permission.permissionId.toLowerCase() ===
                        requiredPermissionId.toLowerCase() &&
                    addressUtils.isAddressEqual(
                        permission.whereAddress,
                        where,
                    ) &&
                    addressUtils.isAddressEqual(
                        permission.whoAddress,
                        daoAddress,
                    ),
            );
        });
    };

    /**
     * Removes groups that no longer contain any of the given items, so plugin
     * groups whose actions were all filtered out are not rendered empty.
     *
     * @param groups - Candidate groups.
     * @param items - Items that survived filtering.
     * @returns Only the groups still referenced by at least one item's `groupId`.
     */
    private pruneEmptyGroups = (
        groups: IAutocompleteInputGroup[],
        items: IActionComposerInputItem[],
    ): IAutocompleteInputGroup[] => {
        const usedGroupIds = new Set(items.map((item) => item.groupId));

        return groups.filter((group) => usedGroupIds.has(group.id));
    };

    /**
     * Collects the actions of the plugins of the DAO and the forms editing them. The plugins installed on a linked
     * account only add their forms, as their actions are executed by that account.
     */
    private getPluginActions = (dao: IDao, t: TranslationFunction) => {
        const items: IActionComposerInputItem[] = [];
        const groups: IAutocompleteInputGroup[] = [];
        const components: IActionComposerAccount['actions']['components'] = {};

        for (const plugin of dao.plugins) {
            const pluginData = pluginRegistryUtils.getSlotFunction<
                IPluginActionsParams,
                IActionComposerPluginData
            >({
                pluginId: plugin.interfaceType,
                slotId: GovernanceSlotId.GOVERNANCE_PLUGIN_ACTIONS,
            })?.({ plugin, t });

            Object.assign(components, pluginData?.components);

            const isLinkedAccountPlugin =
                !!plugin.daoAddress &&
                !addressUtils.isAddressEqual(plugin.daoAddress, dao.address);

            if (pluginData != null && !isLinkedAccountPlugin) {
                items.push(...pluginData.items);
                groups.push(...pluginData.groups);
            }
        }

        return { items, groups, components };
    };

    /**
     * Collects the actions registered for the permissions and the forms editing them.
     */
    private getPermissionActions = (
        t: TranslationFunction,
        permissions: IDaoPermission[] = [],
    ) => {
        const items: IActionComposerInputItem[] = [];
        const groups: IAutocompleteInputGroup[] = [];
        const components: IActionComposerAccount['actions']['components'] = {};

        // Deduplicate permissions by permissionId
        const uniquePermissions = new Map(
            permissions.map((permission) => [
                permission.permissionId,
                permission,
            ]),
        );

        for (const {
            permissionId,
            whereAddress,
        } of uniquePermissions.values()) {
            const permissionData = actionViewRegistry.getActionsForPermissionId(
                permissionId,
                whereAddress,
                t,
            );

            items.push(...permissionData.items);
            Object.assign(components, permissionData.components);

            if (permissionData.group != null) {
                groups.push(permissionData.group);
            }
        }

        return { items, groups, components };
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
