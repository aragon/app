import type { ProposalActionComponent } from '@aragon/gov-ui-kit';
import type { Network } from '@/shared/api/daoService';
import type { IAutocompleteInputGroup } from '@/shared/components/forms/autocompleteInput';
import type { IProposalAction } from '../../api/governanceService';
import type { IProposalActionData } from '../createProposalForm';
import type { IActionComposerInputItem } from './actionComposerInput';

/**
 * Actions the composer offers for the account the actions are executed from, e.g. the owner actions of a Safe.
 */
export interface IActionComposerAccountActions {
    /**
     * Composer items of the account actions, in the order they are offered. The transfer is not one of them, see
     * `transfer` of the account.
     */
    items: IActionComposerInputItem[];
    /**
     * Composer groups the account action items belong to.
     */
    groups: IAutocompleteInputGroup[];
    /**
     * Components rendering the account actions in edit mode, keyed by action type.
     */
    components: Record<string, ProposalActionComponent<IProposalActionData>>;
}

/**
 * How the account sends assets.
 */
export interface IActionComposerAccountTransfer {
    /**
     * Address the transfers are sent from. Left out for a DAO: the DAO of the action (`daoId`) sends them.
     */
    from?: string;
}

/**
 * Account the actions are composed for, the one that executes them: a DAO, a Safe, or an account of another chain
 * known by its network only. Everything specific to it reaches the composer and the actions list through this object.
 */
export interface IActionComposerAccount {
    /**
     * Network the actions are executed on.
     */
    network: Network;
    /**
     * Address of the account, unknown for the actions forwarded to another chain. WalletConnect dApps connect to it,
     * so WalletConnect is only offered when it is set.
     */
    address?: string;
    /**
     * Set when the account can send assets. The composer then offers the transfer, listed before the other actions of
     * the account, the transfer to a pasted address and the authorized transfers; it offers none of them when omitted.
     */
    transfer?: IActionComposerAccountTransfer;
    /**
     * Actions offered for the account, and the components editing them.
     */
    actions: IActionComposerAccountActions;
    /**
     * Values set on every action added for the account.
     */
    actionDefaults?: Pick<IProposalActionData, 'daoId'>;
    /**
     * Shapes the decoded actions, imported from a file or received through WalletConnect, for the forms of the account.
     * Every action is left to the decoded view when omitted.
     */
    normalizeDecodedActions?: (actions: IProposalAction[]) => IProposalAction[];
}
