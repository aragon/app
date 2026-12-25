import { formatterUtils, NumberFormat } from '@aragon/gov-ui-kit';
import { formatUnits, type Hex, zeroAddress } from 'viem';
import type { Network } from '@/shared/api/daoService';
import type { ISafeMultisigTransaction } from '@/shared/api/safeService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useToken } from '@/shared/hooks/useToken';

export interface IUseSafeGasRefundParams {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Transaction to describe the refund of, undefined when it is not known yet.
     */
    transaction?: ISafeMultisigTransaction;
}

const translationKey = 'app.safe.safeGasRefund';

/**
 * Describes the refund a Safe transaction pays out of the Safe's funds for the gas of its execution: at which price and
 * to whom. Undefined for a transaction without one, which is any transaction with no gas price, and while the gas token
 * is read.
 */
export const useSafeGasRefund = (
    params: IUseSafeGasRefundParams,
): string | undefined => {
    const { network, transaction } = params;

    const { t } = useTranslations();
    const { id: chainId, nativeCurrency } = networkDefinitions[network];

    const hasRefund =
        transaction != null && BigInt(transaction.gasPrice) > BigInt(0);
    const isNative = transaction?.gasToken === zeroAddress;

    const { data: gasToken, isLoading } = useToken({
        address: transaction?.gasToken as Hex,
        chainId,
        enabled: hasRefund && !isNative,
    });

    if (!hasRefund || isLoading) {
        return undefined;
    }

    const { baseGas, gasPrice, refundReceiver } = transaction;
    const token = isNative ? nativeCurrency : gasToken;
    const formatAmount = (amount: bigint) =>
        token == null
            ? t(`${translationKey}.unknownToken`, { amount: amount.toString() })
            : `${formatterUtils.formatNumber(
                  formatUnits(amount, token.decimals),
                  { format: NumberFormat.TOKEN_AMOUNT_LONG },
              )} ${token.symbol}`;

    return t(
        `${translationKey}.${refundReceiver === zeroAddress ? 'toExecutor' : 'toReceiver'}`,
        // The gas used is not known, and no field caps it: `safeTxGas` leaves out what the Safe itself spends on the call.
        {
            price: formatAmount(BigInt(gasPrice)),
            fixed: formatAmount(BigInt(baseGas) * BigInt(gasPrice)),
        },
    );
};
