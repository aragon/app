import { addressUtils } from '@aragon/gov-ui-kit';
import { formatUnits, isHex, toFunctionSelector, zeroAddress } from 'viem';
import {
    type IProposalAction,
    ProposalActionType,
} from '@/modules/governance/api/governanceService';
import { MultisigProposalActionType } from '@/plugins/multisigPlugin/types';
import {
    type ITokenActionChangeSettings,
    type ITokenPlugin,
    TokenProposalActionType,
} from '@/plugins/tokenPlugin/types';
import { tokenSettingsUtils } from '@/plugins/tokenPlugin/utils/tokenSettingsUtils';
import {
    type IDao,
    type IDaoPlugin,
    type Network,
    PluginInterfaceType,
} from '@/shared/api/daoService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { smartContractService } from '../../api/smartContractService';

const erc20TransferSelector = toFunctionSelector(
    'function transfer(address,uint256)',
);

/**
 * Extended action data for imported transfer actions.
 * Includes temporary rawAmount field used until token decimals are fetched.
 */
export interface IImportedTransferActionData {
    /**
     * Raw amount value in wei for ERC20 transfers.
     * Used temporarily for imported actions until token decimals are fetched by the component.
     */
    rawAmount?: string;
}

/**
 * Account running the decoded actions outside DAO context, e.g. a Safe.
 */
export interface IDecodedActionsAccount {
    /**
     * Network the account is deployed on.
     */
    network: Network;
    /**
     * Address of the account, the sender of the actions.
     */
    address: string;
}

export interface IExportedAction {
    /**
     * Recipient address or contract address.
     */
    to: string;
    /**
     * ETH value to send (in wei). Always a string when exported, since a wei amount does not fit a JS number. A number
     * is still accepted on import, for files written by other tools.
     */
    value: number | string;
    /**
     * Encoded function call data (hex string).
     */
    data: string;
}

/**
 * Minimal shape an action must have to be exported. Kept narrower than `IProposalAction` so that raw
 * action tuples (e.g. actions decoded from a cross-chain message payload) can be exported as well.
 */
export type IExportableAction = Pick<IProposalAction, 'to' | 'value' | 'data'>;

export interface IImportActionsResult {
    /**
     * Whether the import was successful.
     */
    success: boolean;
    /**
     * Parsed actions if successful.
     */
    actions?: IExportedAction[];
    /**
     * Translation key for error message if failed.
     */
    errorKey?: string;
}

class ProposalActionsImportExportUtils {
    /**
     * Exports actions to a JSON-serializable format. Values are exported as strings: a wei amount does not survive a
     * JS number (anything above 2^53 wei, i.e. ~0.009 ETH, is silently rounded, and large amounts serialize to
     * exponential notation), and the import path accepts a decimal string already.
     */
    exportActionsToJSON = (actions: IExportableAction[]): IExportedAction[] =>
        actions.map((action) => ({
            to: action.to,
            // Kept verbatim: a string value is already exact, and a bigint (possible at runtime even though the type
            // says otherwise) is stringified rather than narrowed to a number.
            value: String(action.value || '0'),
            data: action.data,
        }));

    /**
     * Downloads actions as a JSON file.
     */
    downloadActionsAsJSON = (
        actions: IExportableAction[],
        filename = 'actions.json',
    ): void => {
        const exportedActions = this.exportActionsToJSON(actions);
        const jsonString = JSON.stringify(exportedActions, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    /**
     * Validates and parses imported JSON actions.
     */
    validateAndParseActions = (jsonString: string): IImportActionsResult => {
        try {
            const parsed: unknown = JSON.parse(jsonString);

            if (!Array.isArray(parsed)) {
                return {
                    success: false,
                    errorKey:
                        'app.governance.createProposalForm.actionsImportExport.errors.invalidFormat',
                };
            }

            for (const action of parsed) {
                const errorKey = this.validateActionStructure(action);
                if (errorKey) {
                    return {
                        success: false,
                        errorKey,
                    };
                }
            }

            return {
                success: true,
                actions: parsed as IExportedAction[],
            };
        } catch {
            return {
                success: false,
                errorKey:
                    'app.governance.createProposalForm.actionsImportExport.errors.invalidJSON',
            };
        }
    };

    /**
     * Decodes imported actions using the smart contract service. The DAO is optional to support decoding
     * outside a DAO context, see `normalizeDecodedActions` for the views the actions then get, unless a `normalize`
     * function is given to shape the decoded actions instead.
     */
    decodeActions = async (
        actions: IExportedAction[],
        network: Network,
        dao?: IDao,
        account?: IDecodedActionsAccount,
        normalize?: (decodedActions: IProposalAction[]) => IProposalAction[],
    ): Promise<IProposalAction[]> => {
        const from = dao?.address ?? account?.address;
        const decodedActions =
            await smartContractService.decodeTransactionsLight({
                urlParams: { network },
                queryParams: from != null ? { from } : undefined,
                body: actions,
            });

        return normalize != null
            ? normalize(decodedActions)
            : this.normalizeDecodedActions(decodedActions, dao, account);
    };

    /**
     * Normalize decoded actions to a format expected by create action input forms (basic views). Outside DAO context
     * only transfers have a basic view, and only when the account sending them is known: every other action, and every
     * action without an account, is left to the decoded view (`Unknown` type).
     * @param decodedActions - Actions as decoded by the backend.
     * @param dao - DAO the actions are composed for.
     * @param account - Account running the actions outside DAO context, ignored when `dao` is set.
     */
    normalizeDecodedActions = (
        decodedActions: IProposalAction[],
        dao?: IDao,
        account?: IDecodedActionsAccount,
    ): IProposalAction[] => {
        if (dao == null) {
            return decodedActions.map((action) =>
                account != null && this.isTransferAction(action)
                    ? {
                          ...this.normalizeTransferAction(
                              action,
                              account.network,
                          ),
                          from: account.address,
                      }
                    : { ...action, type: 'Unknown' },
            );
        }

        const { plugins } = dao;

        return decodedActions.map((action) => {
            const meta = this.findPluginMetaByAddress(plugins, action.to);

            if (
                (
                    [
                        MultisigProposalActionType.MULTISIG_ADD_MEMBERS,
                        MultisigProposalActionType.MULTISIG_REMOVE_MEMBERS,
                    ] as string[]
                ).includes(action.type)
            ) {
                return this.normalizeMultisigMemberAction(action, meta);
            }

            if (
                action.type ===
                MultisigProposalActionType.UPDATE_MULTISIG_SETTINGS
            ) {
                return this.normalizeMultisigSettingsAction(action, meta);
            }

            if (action.type === TokenProposalActionType.UPDATE_VOTE_SETTINGS) {
                return this.normalizeTokenVoteSettingsAction(
                    action as ITokenActionChangeSettings,
                    meta,
                );
            }

            if (action.type === TokenProposalActionType.MINT) {
                return this.normalizeTokenMintAction(action, plugins);
            }

            if (this.isTransferAction(action)) {
                return this.normalizeTransferAction(action, dao.network);
            }

            // For imported actions which are not handled explicitly above, set the type as `Unknown` so that the decoded view is usable.
            return {
                ...action,
                type: 'Unknown',
            };
        });
    };

    /**
     * Normalize multisig member action (add/remove members)
     */
    private normalizeMultisigMemberAction = (
        action: IProposalAction,
        meta?: IDaoPlugin,
    ) => {
        if (!meta) {
            // If no meta, it means it's imported in another dao, in which case basic views cannot work.
            return {
                ...action,
                type: 'Unknown',
            };
        }

        // Parse members from action parameters
        const memberAddresses =
            (action.inputData?.parameters?.[0]?.value as string[]) || [];
        const members = memberAddresses.map((address) => ({ address }));

        return {
            ...action,
            meta,
            members,
        };
    };

    /**
     * Normalize multisig update settings action
     */
    private normalizeMultisigSettingsAction = (
        action: IProposalAction,
        meta?: IDaoPlugin,
    ) => {
        if (!meta) {
            // If no meta, it means it's imported in another dao, in which case basic views cannot work.
            return {
                ...action,
                type: 'Unknown',
            };
        }

        const proposedSettingsValues =
            (action.inputData?.parameters?.[0]?.value as (
                | boolean
                | string
            )[]) || [];
        const [onlyListed, minApprovals] = proposedSettingsValues;

        return {
            ...action,
            proposedSettings: {
                onlyListed: Boolean(onlyListed),
                minApprovals: Number(minApprovals),
            },
            meta,
        };
    };

    /**
     * Normalize token vote settings action
     */
    private normalizeTokenVoteSettingsAction = (
        action: ITokenActionChangeSettings,
        meta?: IDaoPlugin,
    ) => {
        if (!meta) {
            // If no meta, it means it's imported in another dao, in which case basic views cannot work.
            return {
                ...action,
                type: 'Unknown',
            };
        }

        // Array format: [votingMode, supportThreshold, minParticipation, minDuration, minProposerVotingPower]
        const proposedSettings =
            (action.inputData?.parameters?.[0]?.value as string[]) || [];
        const [
            votingMode,
            supportThreshold,
            minParticipation,
            minDuration,
            minProposerVotingPower,
        ] = proposedSettings;

        return {
            ...action,
            proposedSettings: {
                votingMode: Number(votingMode),
                supportThreshold: tokenSettingsUtils.ratioToPercentage(
                    Number(supportThreshold),
                ),
                minParticipation: tokenSettingsUtils.ratioToPercentage(
                    Number(minParticipation),
                ),
                minDuration: Number(minDuration),
                minProposerVotingPower: formatUnits(
                    BigInt(minProposerVotingPower),
                    (meta as ITokenPlugin).settings.token.decimals,
                ),
            },
            meta,
        };
    };

    /**
     * Normalize token mint action
     */
    private normalizeTokenMintAction = (
        action: IProposalAction,
        plugins: IDaoPlugin[],
    ) => {
        // In MINT, `to` is the address of the ERC20 token, not the address of the TV plugin!
        const meta = plugins.find(
            (plugin) =>
                plugin.interfaceType === PluginInterfaceType.TOKEN_VOTING &&
                addressUtils.isAddressEqual(
                    action.to,
                    (plugin as ITokenPlugin).settings?.token?.address,
                ),
        ) as ITokenPlugin;

        if (!meta) {
            // If no meta, it means it's imported in another dao, in which case basic views cannot work.
            return {
                ...action,
                type: 'Unknown',
            };
        }

        const receiverAddress = action.inputData?.parameters?.[0]
            ?.value as string;
        const rawAmount = action.inputData?.parameters?.[1]?.value as string;
        const tokenDecimals = meta.settings.token.decimals;

        return {
            ...action,
            receiver: {
                address: receiverAddress,
            },
            amount: formatUnits(BigInt(rawAmount), tokenDecimals),
            meta,
        };
    };

    /**
     * Whether the transfer view can represent the action: a native transfer, or an ERC-20 `transfer(address,uint256)`
     * call. The backend also types `transferFrom` and `safeTransferFrom` calls as transfers, but the view reads the
     * receiver and amount from the first two arguments and re-encodes the call as a plain `transfer`, so those are left
     * to the decoded view.
     * @param action - Decoded action.
     * @returns True when the action has a transfer basic view.
     */
    private isTransferAction = (action: IProposalAction): boolean =>
        action.type === ProposalActionType.TRANSFER_NATIVE ||
        (action.type === ProposalActionType.TRANSFER &&
            action.data.slice(0, 10).toLowerCase() === erc20TransferSelector);

    /**
     * Normalize transfer action (ERC20 and native)
     * @param action - Decoded transfer action.
     * @param network - Network the transfer is sent on.
     */
    private normalizeTransferAction = (
        action: IProposalAction,
        network: Network,
    ) => {
        const { inputData, to, value, type } = action;
        const isNativeTransfer = type === ProposalActionType.TRANSFER_NATIVE;

        // For ERC20 transfers: receiver is in parameters[0], amount is in parameters[1], token address is in 'to'
        // For native transfers: receiver is in 'to', amount is in 'value'
        const receiverAddress = isNativeTransfer
            ? to
            : (inputData?.parameters?.[0]?.value as string);

        const amountValue = isNativeTransfer
            ? value
            : (inputData?.parameters?.[1]?.value as string);

        const tokenAddress = isNativeTransfer ? zeroAddress : to;
        const { nativeCurrency } = networkDefinitions[network];

        // For imported actions, we don't have full token info yet.
        // The token details will be fetched by TransferAssetAction component.
        // We provide minimal token structure with address and network; the native currency is the network's own.
        const tokenInfo = {
            address: tokenAddress,
            network,
            symbol: isNativeTransfer ? nativeCurrency.symbol : '',
            name: isNativeTransfer
                ? nativeCurrency.name
                : inputData?.contract || '',
            logo: '',
            // Default decimals for ERC20, actual decimals will be fetched by component
            decimals: isNativeTransfer ? nativeCurrency.decimals : 18,
            priceUsd: '0',
            totalSupply: null,
        };

        // For native transfers, we can format immediately with the decimals of the native currency
        // For ERC20, we need to wait for the actual decimals to be fetched
        const formattedAmount = isNativeTransfer
            ? formatUnits(BigInt(amountValue), nativeCurrency.decimals)
            : '0';

        return {
            ...action,
            type: ProposalActionType.TRANSFER,
            receiver: {
                address: receiverAddress,
            },
            amount: formattedAmount,
            asset: {
                token: tokenInfo,
                amount: undefined, // Balance will be fetched by component
            },
            // Store raw amount for ERC20 tokens to be formatted once decimals are known
            rawAmount: isNativeTransfer ? undefined : amountValue,
        };
    };

    /**
     * Find plugin metadata by matching address
     */
    private findPluginMetaByAddress = (
        plugins: IDaoPlugin[],
        address: string,
    ) =>
        plugins.find((plugin) =>
            addressUtils.isAddressEqual(plugin.address, address),
        );

    /**
     * Validates a single action structure.
     */
    private validateActionStructure = (action: unknown): string | null => {
        if (typeof action !== 'object' || action === null) {
            return 'app.governance.createProposalForm.actionsImportExport.errors.invalidFormat';
        }

        const actionObj = action as Record<string, unknown>;

        if (
            !('to' in actionObj && 'value' in actionObj && 'data' in actionObj)
        ) {
            return 'app.governance.createProposalForm.actionsImportExport.errors.invalidFormat';
        }

        if (
            typeof actionObj.to !== 'string' ||
            !addressUtils.isAddress(actionObj.to)
        ) {
            return 'app.governance.createProposalForm.actionsImportExport.errors.invalidAddress';
        }

        const isNumber =
            typeof actionObj.value === 'number' && actionObj.value >= 0;
        const isStringNumber =
            typeof actionObj.value === 'string' &&
            actionObj.value.length > 0 &&
            /^(\d+|0x[0-9a-fA-F]+)$/.test(actionObj.value);

        if (!(isNumber || isStringNumber)) {
            return 'app.governance.createProposalForm.actionsImportExport.errors.invalidValue';
        }

        if (typeof actionObj.data !== 'string' || !isHex(actionObj.data)) {
            return 'app.governance.createProposalForm.actionsImportExport.errors.invalidData';
        }

        return null;
    };

    /**
     * Reads a file and returns its content as a string.
     */
    readFileAsText = (file: File): Promise<string> =>
        new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target?.result as string);
            reader.onerror = () => reject(new Error('Failed to read file'));
            reader.readAsText(file);
        });
}

export const proposalActionsImportExportUtils =
    new ProposalActionsImportExportUtils();
