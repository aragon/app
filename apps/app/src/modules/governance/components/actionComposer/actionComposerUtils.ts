import { addressUtils, IconType } from '@aragon/gov-ui-kit';
import { zeroAddress } from 'viem';
import type { IAutocompleteInputGroup } from '@/shared/components/forms/autocompleteInput';
import type { TranslationFunction } from '@/shared/components/translationsProvider';
import {
    type IProposalAction,
    ProposalActionType,
} from '../../api/governanceService';
import {
    type ISmartContractAbi,
    type ISmartContractAbiFunction,
    smartContractService,
} from '../../api/smartContractService';
import type { IExportedAction } from '../../utils/proposalActionsImportExportUtils';
import { proposalActionUtils } from '../../utils/proposalActionUtils';
import { transferActionUtils } from '../../utils/transferActionUtils';
import type { IProposalActionData } from '../createProposalForm';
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
} from './actionComposerUtils.api';

class ActionComposerUtils {
    // A transfer locked to one token (its `lockedToken`): the token field shows it and can't be changed.
    transferActionLocked = transferActionUtils.lockedTransferType;

    private transferSelector = '0xa9059cbb';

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
        const transferItem = this.buildTransferItem(account, t);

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
                                  from: account.transfer?.from,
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
        const transferItem = this.buildTransferItem(account, t);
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
            ...this.getTransferToAddressItems(t, transferItem),
            ...entryItems,
            ...(transferItem != null ? [transferItem] : []),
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
     * Whether the authorized-actions switch starts on. It starts off when actions are authorized but the account can
     * offer none of them, e.g. only transfers for an account that has none: the menu would be empty. An empty list
     * means nothing is authorized, so the switch starts on.
     */
    showsOnlyAuthorizedActions = (
        params: Omit<IGetAllowedActionItemsParams, 'allowedActions'> &
            Partial<Pick<IGetAllowedActionItemsParams, 'allowedActions'>>,
    ): boolean => {
        const { allowedActions, ...otherParams } = params;

        if (allowedActions == null) {
            return false;
        }

        return (
            allowedActions.length === 0 ||
            this.getAllowedActionItems({ ...otherParams, allowedActions })
                .length > 0
        );
    };

    /**
     * Decodes raw actions as sent by the account, and shapes them with `normalizeDecodedActions`.
     */
    decodeActions = async (
        account: IActionComposerAccount,
        actions: IExportedAction[],
    ): Promise<IProposalActionData[]> => {
        const { network, address } = account;
        const decodedActions =
            await smartContractService.decodeTransactionsLight({
                urlParams: { network },
                queryParams: address != null ? { from: address } : undefined,
                body: actions,
            });

        return this.normalizeDecodedActions(account, decodedActions);
    };

    /**
     * Shapes the decoded actions for the forms of the account, or leaves them all to the decoded view (`Unknown` type)
     * when the account has no forms for decoded actions, and sets the values every action of the account has. The `meta`
     * set by the account (e.g. the token-voting plugin of a mint) is kept, the basic views read it: it is not typed on
     * the decoded actions, hence the assertion.
     */
    normalizeDecodedActions = (
        account: IActionComposerAccount,
        actions: IProposalAction[],
    ): IProposalActionData[] => {
        const normalizedActions =
            account.normalizeDecodedActions?.(actions) ??
            actions.map((action) => ({ ...action, type: 'Unknown' }));

        return normalizedActions.map(
            (action) =>
                ({
                    ...action,
                    ...account.actionDefaults,
                }) as IProposalActionData,
        );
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
        const { defaultValue, info } = item;

        if (defaultValue?.inputData == null) {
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
        transferItem?: IActionComposerInputItem,
    ): IActionComposerInputItem[] =>
        transferItem == null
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

    // The transfer of the account, none when it can't send assets.
    private buildTransferItem = (
        { transfer }: IActionComposerAccount,
        t: TranslationFunction,
    ): IActionComposerInputItem | undefined =>
        transfer == null
            ? undefined
            : {
                  id: ProposalActionType.TRANSFER,
                  name: t(
                      `app.governance.actionComposer.nativeItem.${ProposalActionType.TRANSFER}`,
                  ),
                  icon: IconType.APP_TRANSACTIONS,
                  defaultValue: this.buildDefaultActionTransfer({
                      from: transfer.from,
                  }),
              };

    // The transfer of the account, locked to the token and recipient of a permission.
    private buildLockedTransferItem = (
        transferItem: IActionComposerInputItem,
        params: IBuildLockedTransferItemParams,
    ): IActionComposerInputItem => {
        const { token, receiver, from } = params;

        return {
            ...transferItem,
            defaultValue: this.buildDefaultActionTransfer({
                token,
                receiver,
                from,
            }),
            // In the group of the target its permission names: the recipient of an allowed native send, else the token
            // of an allowed ERC-20 transfer. Only an ERC-20 transfer calls `transfer`, so only it shows the selector.
            groupId: receiver ?? token,
            info: addressUtils.isNativeToken(token)
                ? undefined
                : this.transferSelector,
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
