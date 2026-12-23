import { addressUtils, IconType, invariant } from '@aragon/gov-ui-kit';
import type { IDao, IDaoPermission, IDaoPlugin } from '@/shared/api/daoService';
import type { IAutocompleteInputGroup } from '@/shared/components/forms/autocompleteInput';
import type { TranslationFunction } from '@/shared/components/translationsProvider';
import {
    type ActionViewCreateComponent,
    actionViewRegistry,
} from '@/shared/utils/actionViewRegistry';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { permissionNameUtils } from '@/shared/utils/permissionNameUtils';
import { pluginRegistryUtils } from '@/shared/utils/pluginRegistryUtils';
import {
    type IProposalActionUpdatePluginMetadata,
    ProposalActionType,
} from '../../api/governanceService';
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

export interface IGetDaoActionsParams {
    /**
     * DAO to build the actions for.
     */
    dao?: IDao;
    /**
     * Permissions granted to DAO.
     */
    permissions?: IDaoPermission[];
    /**
     * Translation function for the item labels.
     */
    t: TranslationFunction;
}

const setMetadataPermissionId = permissionNameUtils.getPermissionId(
    'SET_METADATA_PERMISSION',
);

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

        const { items, groups } = this.getDaoActions({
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
            // No sender: the DAO of the action sends it.
            transfer: {},
            actions: {
                items: [this.buildMetadataItem(dao, t), ...items],
                groups: [daoGroup, ...groups],
                components: {
                    [ProposalActionType.METADATA_UPDATE]:
                        UpdateDaoMetadataAction,
                    [ProposalActionType.METADATA_PLUGIN_UPDATE]:
                        UpdatePluginMetadataAction,
                    ...this.getDaoPluginActions(hostDao, t).pluginComponents,
                    ...this.getDaoPluginActions(dao, t).pluginComponents,
                    ...this.getDaoPermissionActions({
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
        };
    };

    getDaoActions = ({ dao, permissions, t }: IGetDaoActionsParams) => {
        // Exclude plugins installed on linked accounts so only the target DAO's
        // own plugin actions appear in the composer.
        const pluginActions = this.getDaoPluginActions(dao, t, {
            excludeLinkedAccountPlugins: true,
        });
        const permissionActions = this.getDaoPermissionActions({
            permissions,
            t,
        });

        // Keep only plugin actions the DAO is authorized to execute, then drop
        // plugin groups left without any items.
        const pluginItems = this.filterItemsByPermission(
            pluginActions.pluginItems,
            permissions,
            dao?.address,
        );
        const pluginGroups = this.pruneEmptyGroups(
            pluginActions.pluginGroups,
            pluginItems,
        );

        return {
            items: [...pluginItems, ...permissionActions.items],
            groups: [...pluginGroups, ...permissionActions.groups],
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
     * @param permissions - Permissions granted on the DAO, or undefined when not loaded.
     * @param daoAddress - Address of the DAO, which must be the grantee (`who`) of the permission.
     * @returns The items the DAO is authorized to execute.
     */
    private filterItemsByPermission = (
        items: IActionComposerInputItem[],
        permissions: IGetDaoActionsParams['permissions'] = [],
        daoAddress?: string,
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
     * Collects the action composer data of every plugin of the DAO. The plugin functions are plain functions, not
     * hooks, so this can run for any number of plugins, including none while the DAO is loading.
     */
    getDaoPluginActions = (
        dao: IDao | undefined,
        t: TranslationFunction,
        { excludeLinkedAccountPlugins = false } = {},
    ) => {
        const { plugins = [] } = dao ?? {};

        // Plugins whose daoAddress is undefined or points to a linked account are excluded.
        const filteredPlugins = excludeLinkedAccountPlugins
            ? plugins.filter(
                  (plugin) =>
                      !plugin.daoAddress ||
                      addressUtils.isAddressEqual(
                          plugin.daoAddress,
                          dao?.address ?? '',
                      ),
              )
            : plugins;

        const pluginActions = filteredPlugins.map((plugin) => {
            const slotFunction = pluginRegistryUtils.getSlotFunction<
                IPluginActionsParams,
                IActionComposerPluginData
            >({
                pluginId: plugin.interfaceType,
                slotId: GovernanceSlotId.GOVERNANCE_PLUGIN_ACTIONS,
            });

            return slotFunction?.({ plugin, t });
        });

        const pluginItems = pluginActions.flatMap((data) => data?.items ?? []);
        const pluginGroups = pluginActions.flatMap(
            (data) => data?.groups ?? [],
        );
        const pluginComponents = pluginActions.reduce(
            (acc, data) => ({ ...acc, ...data?.components }),
            {},
        );

        return { pluginItems, pluginGroups, pluginComponents };
    };

    getDaoPermissionActions = ({
        permissions,
        t,
    }: Omit<IGetDaoActionsParams, 'dao'>) => {
        if (!permissions) {
            return {
                items: [],
                groups: [],
                components: {},
            };
        }

        // Deduplicate permissions by permissionId
        const uniquePermissions = Array.from(
            new Map(
                permissions.map((permission) => [
                    permission.permissionId,
                    permission,
                ]),
            ).values(),
        );

        const result = uniquePermissions.reduce(
            (acc, cur) => {
                const { items, group, components } =
                    actionViewRegistry.getActionsForPermissionId(
                        cur.permissionId,
                        cur.whereAddress,
                        t,
                    );
                return {
                    items: [...acc.items, ...items],
                    groups: group ? [...acc.groups, group] : acc.groups,
                    components: { ...acc.components, ...components },
                };
            },

            {
                items: [] as IActionComposerInputItem[],
                groups: [] as IAutocompleteInputGroup[],
                components: {} as Record<string, ActionViewCreateComponent>,
            },
        );

        return result;
    };

    getDefaultActionPluginMetadataItem = (
        plugin: IDaoPlugin,
        t: TranslationFunction,
        additionalMetadata?: Record<string, unknown>,
    ): IActionComposerInputItem => {
        const { address } = plugin;

        return {
            id: `${address}-${ProposalActionType.METADATA_PLUGIN_UPDATE}`,
            name: t(
                `app.governance.actionComposer.nativeItem.${ProposalActionType.METADATA_PLUGIN_UPDATE}`,
            ),
            icon: IconType.SETTINGS,
            groupId: address,
            defaultValue: this.buildDefaultActionPluginMetadata(
                plugin,
                additionalMetadata,
            ),
            requiredPermissionId: setMetadataPermissionId,
        };
    };

    private buildDefaultActionPluginMetadata = (
        plugin: IDaoPlugin,
        additionalMetadata?: Record<string, unknown>,
    ): IProposalActionUpdatePluginMetadata => {
        const { name, processKey, description, links: resources } = plugin;
        const existingMetadata = {
            name,
            processKey,
            description,
            resources,
            ...additionalMetadata,
        };

        return {
            type: ProposalActionType.METADATA_PLUGIN_UPDATE,
            from: '',
            to: plugin.address,
            data: '',
            value: '0',
            existingMetadata,
            proposedMetadata: existingMetadata,
            inputData: {
                function: 'setMetadata',
                contract: plugin.interfaceType,
                parameters: [
                    {
                        name: '_metadata',
                        type: 'bytes',
                        notice: 'The IPFS hash of the new metadata object',
                        value: '',
                    },
                ],
            },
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
