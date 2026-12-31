import {
    AddressOutput,
    HashOutput,
    type IDefinitionSetting,
} from '@aragon/gov-ui-kit';
import type { ISafeMultisigTransaction } from '@/shared/api/safeService';
import type { TranslationFunction } from '@/shared/components/translationsProvider';
import { safeTransactionEnvelopeUtils } from '../safeTransactionEnvelopeUtils';

export interface ISafeTransactionDetailsRowsParams {
    /**
     * Transaction to describe.
     */
    transaction: ISafeMultisigTransaction;
    /**
     * Address of the Safe the transaction belongs to.
     */
    safeAddress: string;
    /**
     * Contract version of the Safe, null when unknown.
     */
    safeVersion: string | null;
    /**
     * Chain the Safe is deployed on.
     */
    chainId: number;
    /**
     * Translation function.
     */
    t: TranslationFunction;
}

const translationKey = 'app.safe.safeTransactionDetails';

class SafeTransactionDetailsUtils {
    /**
     * Technical details of a Safe transaction: the fields an owner signs besides its call, and the hashes to compare
     * with a hardware wallet. The domain and message hashes are left out for a Safe whose version does not let the app
     * compute them.
     */
    getRows = (
        params: ISafeTransactionDetailsRowsParams,
    ): IDefinitionSetting[] => {
        const { transaction, safeAddress, safeVersion, chainId, t } = params;

        const { domainHash, messageHash } =
            safeTransactionEnvelopeUtils.getVerificationHashes({
                transaction,
                safeAddress,
                safeVersion,
                chainId: BigInt(chainId),
            });

        const values = (
            ['nonce', 'safeTxGas', 'baseGas', 'gasPrice'] as const
        ).map((field) => ({
            term: t(`${translationKey}.${field}`),
            definition: transaction[field],
        }));

        // The zero address stands for the native token and for whoever executes, as a wallet shows it.
        const addresses = (['gasToken', 'refundReceiver'] as const).map(
            (field) => ({
                term: t(`${translationKey}.${field}`),
                definition: (
                    <AddressOutput
                        address={transaction[field]}
                        mode="address"
                    />
                ),
            }),
        );

        const hashes = Object.entries({
            domainHash,
            messageHash,
            safeTxHash: transaction.safeTxHash,
        }).flatMap(([field, hash]) =>
            hash == null
                ? []
                : [
                      {
                          term: t(`${translationKey}.${field}`),
                          definition: <HashOutput value={hash} />,
                      },
                  ],
        );

        return [...values, ...addresses, ...hashes];
    };
}

export const safeTransactionDetailsUtils = new SafeTransactionDetailsUtils();
