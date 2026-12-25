import { addressUtils, IconType, invariant } from '@aragon/gov-ui-kit';
import { zeroAddress } from 'viem';
import type { IDao, IDaoPlugin } from '@/shared/api/daoService';
import type { IAutocompleteInputGroup } from '@/shared/components/forms/autocompleteInput';
import type { TranslationFunction } from '@/shared/components/translationsProvider';
import {
    type ActionViewCreateComponent,
    actionViewRegistry,
} from '@/shared/utils/actionViewRegistry';
import { permissionNameUtils } from '@/shared/utils/permissionNameUtils';
import { pluginRegistryUtils } from '@/shared/utils/pluginRegistryUtils';
import {
    type IProposalAction,
    type IProposalActionUpdatePluginMetadata,
    ProposalActionType,
} from '../../api/governanceService';
import type {
    ISmartContractAbi,
    ISmartContractAbiFunction,
} from '../../api/smartContractService';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import type {
    IActionComposerPluginData,
    IPluginActionsParams,
} from '../../types';
import { proposalActionUtils } from '../../utils/proposalActionUtils';
import { transferActionUtils } from '../../utils/transferActionUtils';
import type { IActionComposerAccount } from './actionComposerAccount.api';
import type { IActionComposerInputItem } from './actionComposerInput';
import {
    ActionItemId,
    type IBuildDefaultActionTransferParams,
    type IBuildLockedTransferItemParams,
    type IBuildUnverifiedAllowedActionParams,
    type IGetActionGroupsParams,
    type IGetActionItemsParams,
    type IGetAllowedActionGroupsParams,
    type IGetAllowedActionItemsParams,
    type IGetDaoActionsParams,
} from './actionComposerUtils.api';

const setMetadataPermissionId = permissionNameUtils.getPermissionId(
    'SET_METADATA_PERMISSION',
);

class ActionComposerUtils {
    // A transfer locked to one token (its `lockedToken`): the token field shows it and can't be changed.
    transferActionLocked = transferActionUtils.lockedTransferType;

    private transferSelector = '0xa9059cbb';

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

    getAllowedActionGroups = ({
        t,
        account,
        allowedActions,
    }: IGetAllowedActionGroupsParams): IAutocompleteInputGroup[] => {
        const accountGroup = account.actions.groups.find((group) =>
            addressUtils.isAddressEqual(group.id, account.address),
        );

        return allowedActions.map((action) =>
            accountGroup != null &&
            addressUtils.isAddressEqual(action.target, account.address)
                ? accountGroup
                : this.buildCustomActionGroup({
                      name:
                          action.decoded?.contractName ??
                          t('app.governance.actionComposer.unverifiedContract'),
                      address: action.target,
                  }),
        );
    };

    getAllowedActionItems = (
        params: IGetAllowedActionItemsParams,
    ): IActionComposerInputItem[] => {
        const { t, account, allowedActions, excludeActionTypes } = params;
        const nativeActionItems = account.actions.items.map(
            this.infoToSelectorMapper,
        );
        const transferItem = this.findTransferItem(account.actions.items);

        const actionItems = allowedActions.map(
            (action, actionIndex): IActionComposerInputItem | undefined => {
                const { selector, target, decoded } = action;

                // Transfers and native items share one ID per kind, so the backend ID of the action tells them apart:
                // the input resolves the item picked by its ID.
                const withActionId = (item: IActionComposerInputItem) => ({
                    ...item,
                    id: `${item.id}-${action.id}`,
                });

                // A call with no selector sends the native currency to the target; an ERC-20 transfer sends the target
                // token. The permission sets the token, so both are locked to it. The account sends them as it does its
                // own transfer: not offered when it has none, as nothing tells who sends them.
                if (selector === null || selector === this.transferSelector) {
                    const isNativeTransfer = selector === null;

                    return transferItem == null
                        ? undefined
                        : withActionId(
                              this.buildLockedTransferItem(transferItem, {
                                  token: isNativeTransfer
                                      ? zeroAddress
                                      : target,
                                  receiver: isNativeTransfer
                                      ? target
                                      : undefined,
                              }),
                          );
                }

                // Use native item if available to enable proper basic view
                const nativeItem = nativeActionItems.find(
                    (item) =>
                        addressUtils.isAddressEqual(item.groupId, target) &&
                        item.info === selector,
                );

                if (nativeItem) {
                    return withActionId(nativeItem);
                }

                // Only a fully decoded action can carry `inputData`: the fallback labels belong to the
                // composer dropdown, never to the action itself, as `ProposalActionsItem` resolves the
                // "unverified contract" / "unknown function" labels and the warning from a null
                // `inputData` on its own.
                const { contractName, functionName, inputs, stateMutability } =
                    decoded ?? {};
                const item =
                    contractName != null && functionName != null
                        ? this.buildDefaultCustomAction(
                              { address: target, name: contractName },
                              {
                                  name: functionName,
                                  stateMutability,
                                  parameters: inputs ?? [],
                              },
                              actionIndex,
                          )
                        : this.buildUnverifiedAllowedAction({
                              target,
                              selector,
                              functionName,
                              index: actionIndex,
                              t,
                          });

                item.info = selector;

                return item;
            },
        );

        return this.excludeItemsByType(
            actionItems.filter((item) => item != null),
            excludeActionTypes,
        );
    };

    getActionGroups = (
        params: IGetActionGroupsParams,
    ): IAutocompleteInputGroup[] => {
        const { account, abis } = params;
        const { groups } = account.actions;

        const accountGroupIds = new Set(groups.map((group) => group.id));
        const customGroups = abis
            .map(this.buildCustomActionGroup)
            .filter((customGroup) => !accountGroupIds.has(customGroup.id));

        // NOTE: order of groups is not important here, as it's determined by the autocomplete input component based on items order.
        return [...customGroups, ...groups];
    };

    getActionItems = (
        params: IGetActionItemsParams,
    ): IActionComposerInputItem[] => {
        const {
            t,
            account,
            abis,
            excludeActionTypes,
            entryItems = [],
        } = params;

        // Show items in the following order:
        // 1. NO CONTRACT: first show actions not belonging to any group (i.e. add contract, the entry items, transfer)
        // 2. CUSTOM ACTIONS: second, show imported custom contracts with its actions, but only contracts which are unique, i.e. there is no collision with some of the native contracts.
        // 3. NATIVE ACTIONS: finally, show native contracts with its actions, but merge them with custom actions if they have the same groupId (i.e. account address).
        const completeCustomItems = this.getCustomActionItems({ t, abis }).map(
            this.infoToSelectorMapper,
        );
        const completeNativeItems = account.actions.items.map(
            this.infoToSelectorMapper,
        );

        const {
            nonGroupItems: nonGroupCustomItems,
            itemsByGroup: customItemsByGroup,
        } = this.groupActionItems(completeCustomItems);
        const {
            nonGroupItems: nativeNonGroupItems,
            itemsByGroup: nativeItemsByGroup,
        } = this.groupActionItems(completeNativeItems);

        const allNonGroupItems = [
            ...nonGroupCustomItems,
            ...this.getTransferToAddressItems(t, nativeNonGroupItems),
            ...entryItems,
            ...nativeNonGroupItems,
        ];
        const finalCustomItems = this.getFinalCustomItems(
            customItemsByGroup,
            nativeItemsByGroup,
        );
        const finalNativeItems = this.getFinalNativeItems(
            nativeItemsByGroup,
            customItemsByGroup,
        );

        const allItems = [
            ...allNonGroupItems,
            ...finalCustomItems,
            ...finalNativeItems,
        ];

        return this.excludeItemsByType(allItems, excludeActionTypes);
    };

    /**
     * Shapes the decoded actions for the forms of the account, or leaves them all to the decoded view (`Unknown` type)
     * when the account has no forms for decoded actions.
     */
    normalizeDecodedActions = (
        account: IActionComposerAccount,
        actions: IProposalAction[],
    ): IProposalAction[] =>
        account.normalizeDecodedActions?.(actions) ??
        actions.map((action) => ({ ...action, type: 'Unknown' }));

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

    // Excluding the transfer excludes the transfers locked to a token too.
    private excludeItemsByType = (
        items: IActionComposerInputItem[],
        excludeActionTypes: string[] = [],
    ): IActionComposerInputItem[] => {
        const excludedTypes = new Set(excludeActionTypes);

        if (excludedTypes.has(ProposalActionType.TRANSFER)) {
            excludedTypes.add(this.transferActionLocked);
        }

        return items.filter(
            ({ defaultValue }) =>
                defaultValue?.type == null ||
                !excludedTypes.has(defaultValue.type),
        );
    };

    private findTransferItem = (items: IActionComposerInputItem[]) =>
        items.find((item) => item.id === ProposalActionType.TRANSFER);

    private groupActionItems = (items: IActionComposerInputItem[]) =>
        items.reduce<{
            nonGroupItems: IActionComposerInputItem[];
            itemsByGroup: Partial<Record<string, IActionComposerInputItem[]>>;
        }>(
            (acc, item) => {
                const { groupId } = item;

                if (groupId) {
                    (acc.itemsByGroup[groupId] ??= []).push(item);
                } else {
                    acc.nonGroupItems.push(item);
                }

                return acc;
            },
            { nonGroupItems: [], itemsByGroup: {} },
        );

    /**
     * Returns custom items with groupId that are not present in the native groups.
     * This is used to ensure that custom items are not duplicated in the final list of items.
     * @param customItemsByGroup
     * @param nativeItemsByGroup
     */
    private getFinalCustomItems = (
        customItemsByGroup: Partial<Record<string, IActionComposerInputItem[]>>,
        nativeItemsByGroup: Partial<Record<string, IActionComposerInputItem[]>>,
    ) =>
        Object.entries(customItemsByGroup).reduce<IActionComposerInputItem[]>(
            (acc, [groupId, items]) => {
                if (nativeItemsByGroup[groupId] == null) {
                    acc.push(...items!);
                }
                return acc;
            },
            [],
        );

    /**
     * Returns all native items, but merges custom items with the same groupId by:
     *   - keeping the native item if it exists, and
     *   - keeping the order of custom items.
     * @param nativeItemsByGroup
     * @param customItemsByGroup
     */
    private getFinalNativeItems = (
        nativeItemsByGroup: Partial<Record<string, IActionComposerInputItem[]>>,
        customItemsByGroup: Partial<Record<string, IActionComposerInputItem[]>>,
    ) =>
        Object.entries(nativeItemsByGroup).reduce<IActionComposerInputItem[]>(
            (acc, [groupId, items]) => {
                const customItemsForGroup = customItemsByGroup[groupId];

                if (customItemsForGroup) {
                    const customItems = customItemsForGroup.map((item) => {
                        // Go through custom items and if there is a native item with the same function selector, use that instead!
                        // info === fn_selector
                        const nativeItem = items?.find(
                            (nativeItem) =>
                                nativeItem.info &&
                                nativeItem.info === item.info,
                        );
                        return nativeItem ?? item;
                    });
                    acc.push(...customItems);
                } else {
                    // no custom items for this group, just add native items
                    acc.push(...items!);
                }
                return acc;
            },
            [],
        );

    private infoToSelectorMapper = (item: IActionComposerInputItem) => ({
        ...item,
        info: this.getFunctionSelector(item),
    });

    private getFunctionSelector = (item: IActionComposerInputItem) => {
        const { defaultValue, id, info } = item;

        if (
            defaultValue?.inputData == null ||
            id === ProposalActionType.TRANSFER
        ) {
            return;
        }

        return (
            info ?? proposalActionUtils.actionToFunctionSelector(defaultValue)
        );
    };

    private buildCustomActionGroup = ({
        address,
        name,
    }: Pick<ISmartContractAbi, 'address' | 'name'>) => ({
        id: address,
        name,
        address,
        indexData: [address],
    });

    private getCustomActionItems = ({
        abis,
        t,
    }: Pick<
        IGetActionItemsParams,
        'abis' | 't'
    >): IActionComposerInputItem[] => {
        const customActionItems = abis.map((abi) => {
            const functionActions = abi.functions.map((abiFunction, index) =>
                this.buildDefaultCustomAction(abi, abiFunction, index),
            );

            const rawCalldataAction = this.buildDefaultRawCalldataAction(
                abi,
                t,
            );

            return [...functionActions, rawCalldataAction];
        });

        return [
            {
                id: ActionItemId.ADD_CONTRACT,
                name: t(
                    `app.governance.actionComposer.customItem.${ActionItemId.ADD_CONTRACT}`,
                ),
                icon: IconType.PLUS,
                isVisible: () => true,
                // It opens the dialog that imports the contract.
                closesMenu: true,
            },
            ...customActionItems.flat(),
        ];
    };

    // A transfer to the address typed or pasted in the search, shown only then: the composer fills its recipient.
    private getTransferToAddressItems = (
        t: TranslationFunction,
        nonGroupItems: IActionComposerInputItem[],
    ): IActionComposerInputItem[] => {
        const transferItem = this.findTransferItem(nonGroupItems);

        return transferItem == null
            ? []
            : [
                  {
                      ...transferItem,
                      id: ActionItemId.TRANSFER_TO_ADDRESS,
                      name: t(
                          `app.governance.actionComposer.customItem.${ActionItemId.TRANSFER_TO_ADDRESS}`,
                      ),
                      // Strict: a mixed-case address with a wrong checksum, a typo, is never offered.
                      isVisible: (query) =>
                          addressUtils.isAddress(query.trim(), {
                              strict: true,
                          }),
                  },
              ];
    };

    /**
     * Builds the transfer item of an account, listed first in its items.
     * @param t - Translation function.
     * @param params - Sender of the transfer, left out for a DAO: the DAO of the action sends it.
     */
    buildTransferItem = (
        t: TranslationFunction,
        params: Pick<IBuildDefaultActionTransferParams, 'from'> = {},
    ): IActionComposerInputItem => ({
        id: ProposalActionType.TRANSFER,
        name: t(
            `app.governance.actionComposer.nativeItem.${ProposalActionType.TRANSFER}`,
        ),
        icon: IconType.APP_TRANSACTIONS,
        defaultValue: this.buildDefaultActionTransfer(params),
    });

    // The transfer of the account, same sender included, locked to the token and recipient of a permission.
    private buildLockedTransferItem = (
        transferItem: IActionComposerInputItem,
        params: IBuildLockedTransferItemParams,
    ): IActionComposerInputItem => {
        const { token, receiver } = params;

        return {
            ...transferItem,
            defaultValue: this.buildDefaultActionTransfer({
                token,
                receiver,
                from: transferItem.defaultValue?.from,
            }),
            // In the group of the target its permission names: the recipient of an allowed native send, else the token
            // of an allowed ERC-20 transfer. Only an ERC-20 transfer calls `transfer`, so only it shows the selector.
            groupId: receiver ?? token,
            info: addressUtils.isNativeToken(token)
                ? undefined
                : this.transferSelector,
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

    private buildDefaultCustomAction = (
        {
            address: contractAddress,
            name: contractName,
        }: Pick<ISmartContractAbi, 'address' | 'name'>,
        {
            name: functionName,
            stateMutability,
            parameters,
        }: ISmartContractAbiFunction,
        index: number,
    ): IActionComposerInputItem => ({
        id: `${contractAddress}-${functionName}-${index.toString()}`,
        name: functionName,
        icon: IconType.SLASH,
        groupId: contractAddress,
        defaultValue: {
            type: ActionItemId.CUSTOM_ACTION,
            to: contractAddress,
            from: '',
            data: '',
            value: '0',
            inputData: {
                function: functionName,
                contract: contractName,
                stateMutability,
                parameters: parameters.map((parameter) => ({
                    ...parameter,
                    value: undefined,
                })),
            },
        },
    });

    /**
     * Builds the composer item of an allowed action whose contract or function name the backend could not
     * decode. The item keeps readable labels for the dropdown, while its action carries `inputData: null`
     * so the action item renders the unverified labels plus warning itself and offers the raw-calldata
     * view only - the ABI needed by the decoded view is exactly what is missing here.
     */
    private buildUnverifiedAllowedAction = ({
        target,
        selector,
        functionName,
        index,
        t,
    }: IBuildUnverifiedAllowedActionParams): IActionComposerInputItem => ({
        id: `${target}-${selector}-${index.toString()}`,
        name:
            functionName ?? t('app.governance.actionComposer.unknownFunction'),
        icon: IconType.SLASH,
        groupId: target,
        defaultValue: {
            type: ActionItemId.CUSTOM_ACTION,
            to: target,
            from: '',
            data: '',
            value: '0',
            inputData: null,
        },
    });

    private buildDefaultRawCalldataAction = (
        { address, name }: ISmartContractAbi,
        t: TranslationFunction,
    ): IActionComposerInputItem => ({
        id: `${address}-${ActionItemId.RAW_CALLDATA}`,
        name: t(
            `app.governance.actionComposer.customItem.${ActionItemId.RAW_CALLDATA}`,
        ),
        icon: IconType.BLOCKCHAIN_SMARTCONTRACT,
        groupId: address,
        defaultValue: {
            type: ActionItemId.RAW_CALLDATA,
            to: address,
            from: '',
            data: '',
            value: '0',
            inputData: {
                function: t(
                    'app.governance.actionComposer.rawCalldataFunction',
                ),
                contract: name,
                parameters: [],
            },
        },
    });

    /**
     * Builds the default transfer action. Its call (`to`, `value`, `data`) is built at commit from what the user picks,
     * see `transferActionUtils.buildTransferCall`: the values set here are never read.
     */
    buildDefaultActionTransfer = (
        params: IBuildDefaultActionTransferParams,
    ): IProposalAction => {
        const { token, receiver, from } = params;

        return {
            type:
                token != null
                    ? this.transferActionLocked
                    : ProposalActionType.TRANSFER,
            from: from ?? '',
            to: zeroAddress,
            data: '0x',
            value: '0',
            inputData: { function: 'transfer', contract: '', parameters: [] },
            ...(token != null && { lockedToken: token }),
            ...(receiver != null && {
                receiver: { address: receiver },
                lockedReceiver: receiver,
            }),
        } as IProposalAction;
    };
}

export const actionComposerUtils = new ActionComposerUtils();
