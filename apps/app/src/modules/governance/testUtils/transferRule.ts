import { addressUtils } from '@aragon/gov-ui-kit';
import { encodeFunctionData, erc20Abi } from 'viem';

export interface IExpectedTransfer {
    /**
     * Address that receives the asset.
     */
    receiver: string;
    /**
     * Amount sent, in the smallest unit of the asset (wei for the native currency).
     */
    amount: bigint;
    /**
     * Token sent; the native currency of the network when left out.
     */
    token?: string;
}

/**
 * The rule every transfer action must follow, whatever built it (the transfer view, an import, an export):
 * - native: `to` is the receiver, `value` the amount in wei, `data` is `0x`;
 * - ERC-20: `to` is the token, `value` is 0, `data` is `transfer(receiver, amount)`.
 * A transfer with calldata is never sent to its receiver.
 */
export const expectTransferRule = (
    action: { to?: string; value?: unknown; data?: string },
    expected: IExpectedTransfer,
) => {
    const { receiver, amount, token } = expected;

    if (token == null) {
        expect(action.data).toBe('0x');
        expect(String(action.value)).toBe(amount.toString());
        expect(addressUtils.isAddressEqual(action.to, receiver)).toBe(true);
    } else {
        expect(action.data).toBe(
            encodeFunctionData({
                abi: erc20Abi,
                functionName: 'transfer',
                args: [receiver as `0x${string}`, amount],
            }),
        );
        expect(String(action.value)).toBe('0');
        expect(addressUtils.isAddressEqual(action.to, token)).toBe(true);
        expect(addressUtils.isAddressEqual(action.to, receiver)).toBe(false);
    }
};
