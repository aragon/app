import type { IDao, IDaoPermission } from '@/shared/api/daoService';
import type { TranslationFunction } from '@/shared/components/translationsProvider';
import type { IAllowedAction } from '../../api/executeSelectorsService';
import type { ISmartContractAbi } from '../../api/smartContractService';
import type { IActionComposerAccount } from './actionComposerAccount.api';
import type { IActionComposerInputProps } from './actionComposerInput';

export enum ActionItemId {
    CUSTOM_ACTION = 'CUSTOM_ACTION',
    ADD_CONTRACT = 'ADD_CONTRACT',
    TRANSFER_TO_ADDRESS = 'TRANSFER_TO_ADDRESS',
    RAW_CALLDATA = 'RAW_CALLDATA',
    CONNECT_APP = 'CONNECT_APP',
    UPLOAD_ACTIONS = 'UPLOAD_ACTIONS',
}

export interface IGetActionGroupsParams {
    /**
     * Account the actions are composed for.
     */
    account: IActionComposerAccount;
    /**
     * ABIs of the imported smart contracts.
     */
    abis: ISmartContractAbi[];
}

export interface IGetActionItemsParams
    extends IGetActionGroupsParams,
        Pick<IActionComposerInputProps, 'excludeActionTypes' | 'entryItems'> {
    /**
     * Translation function for the item labels.
     */
    t: TranslationFunction;
}

export interface IGetAllowedActionGroupsParams
    extends Pick<IGetActionItemsParams, 'account' | 't'> {
    /**
     * List of allowed actions to transform into action items.
     */
    allowedActions: IAllowedAction[];
}

export interface IGetAllowedActionItemsParams
    extends IGetAllowedActionGroupsParams,
        Pick<IGetActionItemsParams, 'excludeActionTypes'> {}

export interface IBuildUnverifiedAllowedActionParams
    extends Pick<IGetActionItemsParams, 't'> {
    /**
     * Address of the contract being called (`where`).
     */
    target: string;
    /**
     * Selector of the allowed function.
     */
    selector: string;
    /**
     * Name of the called function, set only when the backend decoded it.
     */
    functionName?: string;
    /**
     * Index of the action inside the allowed-actions list, keeping the built item id unique.
     */
    index: number;
}

export interface IGetDaoActionsParams extends Pick<IGetActionItemsParams, 't'> {
    /**
     * DAO to build the actions for.
     */
    dao?: IDao;
    /**
     * Permissions granted to DAO.
     */
    permissions?: IDaoPermission[];
}

export interface IBuildDefaultActionTransferParams {
    /**
     * Token to lock the transfer to; any asset can be picked when omitted.
     */
    token?: string;
    /**
     * The only recipient the transfer may go to: shown, and not changeable.
     */
    receiver?: string;
    /**
     * Account the transfer is sent from. Left empty in DAO context, where the DAO of the action sends it.
     */
    from?: string;
}

export interface IBuildLockedTransferItemParams
    extends Pick<IBuildDefaultActionTransferParams, 'receiver'> {
    /**
     * Token the transfer is locked to, the zero address for the native currency.
     */
    token: string;
}
