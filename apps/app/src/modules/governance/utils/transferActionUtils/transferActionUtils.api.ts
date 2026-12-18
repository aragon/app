import type { IProposalActionInputData } from '@aragon/gov-ui-kit';
import type { Hex } from 'viem';
import type { IAsset } from '@/modules/finance/api/financeService';

export interface ITransferToken {
    /**
     * Address of the token: the zero address for the native currency of the network.
     */
    address: string;
    /**
     * Decimals of the token.
     */
    decimals: number;
}

export interface IBuildTransferParams {
    /**
     * Token to send.
     */
    token?: ITransferToken;
    /**
     * Address that receives the token.
     */
    recipient?: string;
    /**
     * Amount to send, as the user typed it (in units of the token, not its smallest unit).
     */
    amount?: string;
}

export interface ITransferCall {
    /**
     * The recipient for the native currency, the token for an ERC-20 token.
     */
    to: string;
    /**
     * Amount of native currency sent, in wei.
     */
    value: string;
    /**
     * Calldata: none for the native currency, `transfer(recipient, amount)` for an ERC-20 token.
     */
    data: Hex;
}

/**
 * What a transfer action holds in the form: what the user picked, never the call it makes.
 */
export interface ITransferActionData {
    /**
     * Type of the action, `Transfer` or, for a transfer locked to one token, `TransferActionLocked`.
     */
    type: string;
    /**
     * Token picked; set to the native currency of the network for a new transfer.
     */
    asset?: IAsset;
    /**
     * Address that receives the token.
     */
    receiver?: { address?: string };
    /**
     * Amount to send, in units of the token.
     */
    amount?: string;
    /**
     * Amount of an imported ERC-20 transfer in the token's smallest unit, until the token's decimals are known.
     */
    rawAmount?: string;
    /**
     * The only token a locked transfer may send, set when the action is created.
     */
    lockedToken?: string;
    /**
     * The only recipient the transfer may go to, set when the action is created (an allowed native send to the
     * target of its permission).
     */
    lockedReceiver?: string;
    /**
     * What the action calls, as shown: its function, the token's name and, for an ERC-20 token, its parameters.
     */
    inputData?: IProposalActionInputData | null;
}
