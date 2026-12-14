import type { IDao, IDaoPermission } from '@/shared/api/daoService';
import type { IAutocompleteInputGroup } from '@/shared/components/forms/autocompleteInput';
import type { TranslationFunction } from '@/shared/components/translationsProvider';
import type { IAllowedAction } from '../../api/executeSelectorsService';
import type { ISmartContractAbi } from '../../api/smartContractService';
import type {
    IActionComposerInputItem,
    IActionComposerInputProps,
} from './actionComposerInput';

export enum ActionItemId {
    CUSTOM_ACTION = 'CUSTOM_ACTION',
    ADD_CONTRACT = 'ADD_CONTRACT',
    TRANSFER_TO_ADDRESS = 'TRANSFER_TO_ADDRESS',
    RAW_CALLDATA = 'RAW_CALLDATA',
    CONNECT_APP = 'CONNECT_APP',
    UPLOAD_ACTIONS = 'UPLOAD_ACTIONS',
}

export interface IGetActionBaseParams {
    /**
     * DAO to build the native action groups for.
     */
    dao?: IDao;
    /**
     * Translation function for group labels.
     */
    t: TranslationFunction;
}

export interface IGetNativeActionGroupsParams extends IGetActionBaseParams {
    /**
     * Additional action groups.
     */
    nativeGroups: IAutocompleteInputGroup[];
}

export interface IGetNativeActionItemsParams extends IGetActionBaseParams {
    /**
     * Additional action items.
     */
    nativeItems: IActionComposerInputItem[];
    /**
     * Address of the account the actions are executed from outside DAO context, e.g. a Safe. Adds the transfer
     * action, sent from this account, to the items. Ignored when `dao` is set.
     */
    accountAddress?: string;
}

export interface IGetCustomActionParams extends IGetActionBaseParams {
    /**
     * Smart contract ABIs to be processed.
     */
    abis: ISmartContractAbi[];
}

export interface IGetActionItemsParams
    extends IGetCustomActionParams,
        IGetNativeActionItemsParams,
        Pick<IActionComposerInputProps, 'excludeActionTypes' | 'entryItems'> {}

export interface IGetAllowedActionBaseParams extends IGetActionBaseParams {
    /**
     * List of allowed actions to transform into action items.
     */
    allowedActions: IAllowedAction[];
}

export interface IGetAllowedActionItemsParams
    extends IGetAllowedActionBaseParams,
        Pick<IGetNativeActionItemsParams, 'nativeItems'> {}

export interface IBuildUnverifiedAllowedActionParams
    extends Pick<IGetActionBaseParams, 't'> {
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

export interface IGetDaoActionsParams extends IGetActionBaseParams {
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
