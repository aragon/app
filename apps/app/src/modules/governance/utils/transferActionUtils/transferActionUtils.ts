import { addressUtils } from '@aragon/gov-ui-kit';
import {
    encodeFunctionData,
    erc20Abi,
    type Hex,
    maxUint256,
    zeroAddress,
} from 'viem';
import { ProposalActionType } from '@/modules/governance/api/governanceService';
import { bigIntUtils } from '@/shared/utils/bigIntUtils';
import type {
    IBuildTransferParams,
    ITransferActionData,
    ITransferCall,
} from './transferActionUtils.api';

class TransferActionUtils {
    /**
     * Type of a transfer locked to one token (its `lockedToken`): the token field shows it and can't be changed.
     */
    readonly lockedTransferType = 'TransferActionLocked';

    // What a transfer that can't be built shows: nothing, rather than a call it no longer makes.
    private readonly emptyCall = { to: '', value: '', data: '' };

    /**
     * Whether the action is a transfer, whose call is built from what the user picked.
     */
    isTransferAction = (action: { type?: string }): boolean =>
        action.type === ProposalActionType.TRANSFER ||
        action.type === this.lockedTransferType;

    /**
     * Builds the call of a transfer, the only place one is encoded. Native currency (the zero address): `to` is the
     * recipient, `value` the amount, no calldata. ERC-20 token: `to` is the token, no value, calldata
     * `transfer(recipient, amount)`. Returns `undefined`, and never throws, while a part is missing or invalid: no
     * token, a recipient that is not an address, an amount that is empty, not a number, negative, above uint256 or more
     * precise than the token's decimals (it would be rounded).
     */
    buildTransfer = (
        params: IBuildTransferParams,
    ): ITransferCall | undefined => {
        const { token, recipient, amount } = params;

        if (token == null || !addressUtils.isAddress(recipient)) {
            return undefined;
        }

        const units = bigIntUtils.parseExactAmount(amount, token.decimals);

        if (units == null || units < BigInt(0) || units > maxUint256) {
            return undefined;
        }

        const to = recipient as Hex;

        if (token.address === zeroAddress) {
            return { to, value: units.toString(), data: '0x' };
        }

        const data = encodeFunctionData({
            abi: erc20Abi,
            functionName: 'transfer',
            args: [to, units],
        });

        return { to: token.address, value: '0', data };
    };

    /**
     * Builds the call of a transfer action from what the user picked in it. Nothing while an imported ERC-20 transfer
     * waits for the decimals of its token, or when a locked transfer holds another token or recipient than its own.
     */
    buildTransferCall = (
        action: ITransferActionData,
    ): ITransferCall | undefined => {
        const {
            asset,
            receiver,
            amount,
            rawAmount,
            lockedToken,
            lockedReceiver,
        } = action;
        const token = asset?.token;

        const isOtherToken =
            lockedToken != null &&
            !addressUtils.isAddressEqual(token?.address, lockedToken);
        const isOtherReceiver =
            lockedReceiver != null &&
            !addressUtils.isAddressEqual(receiver?.address, lockedReceiver);

        if (rawAmount != null || isOtherToken || isOtherReceiver) {
            return undefined;
        }

        return this.buildTransfer({
            token,
            recipient: receiver?.address,
            amount,
        });
    };

    /**
     * The transfer action as shown before it is committed: with the call it commits to, or an empty one while it
     * can't be built. For display only, never written back to the form.
     */
    withTransferCall = <TAction extends ITransferActionData>(
        action: TAction,
    ): TAction & ITransferCall => {
        // A native transfer that can't be built yet still has no calldata, so its header reads as a native send.
        const isNative = action.asset?.token.address === zeroAddress;
        const call = this.buildTransferCall(action) ?? {
            ...this.emptyCall,
            data: isNative ? '0x' : '',
        };
        const isTokenCall = call.data !== '0x' && call.data !== '';
        const parameters = isTokenCall
            ? [
                  {
                      name: '_to',
                      type: 'address',
                      value: action.receiver?.address,
                  },
                  {
                      name: '_value',
                      type: 'uint256',
                      value: bigIntUtils
                          .parseAmount(
                              action.amount,
                              action.asset?.token.decimals ?? 0,
                          )
                          ?.toString(),
                  },
              ]
            : [];

        return {
            ...action,
            ...call,
            inputData: {
                ...action.inputData,
                function: 'transfer',
                contract: action.asset?.token.name ?? '',
                parameters,
            },
        } as TAction & ITransferCall;
    };
}

export const transferActionUtils = new TransferActionUtils();
