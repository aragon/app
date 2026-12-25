import {
    AddressOutput,
    AlertCard,
    AvatarIcon,
    Card,
    DateFormat,
    formatterUtils,
    IconType,
    useResolveAddressTexts,
} from '@aragon/gov-ui-kit';
import type { Network } from '@/shared/api/daoService';
import type { ISafeMultisigTransaction } from '@/shared/api/safeService';
import { ListItemSummary } from '@/shared/components/listItemSummary';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { safeTransactionUtils } from '../../utils/safeTransactionUtils';
import type { SafeTransactionWarning } from '../../utils/safeTransactionWarningUtils';
import { SafeTransactionWarningTooltip } from '../safeTransactionWarningTooltip';

export interface ISafeTransactionPreviewProps {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe the transaction belongs to.
     */
    safeAddress: string;
    /**
     * Transaction to show, undefined until it is known.
     */
    transaction?: ISafeMultisigTransaction;
    /**
     * Whether the transaction rejects the others on its nonce.
     */
    isRejection: boolean;
    /**
     * Whether the transaction is not queued on the Safe yet.
     */
    isDraft: boolean;
    /**
     * Warnings about the transaction.
     */
    warnings: SafeTransactionWarning[];
}

const translationKey = 'app.safe.safeTransactionPreview';

/**
 * The transaction a dialog is about, as a row of the transaction list shows it, with its warnings.
 */
export const SafeTransactionPreview: React.FC<ISafeTransactionPreviewProps> = (
    props,
) => {
    const {
        network,
        safeAddress,
        transaction,
        isRejection,
        isDraft,
        warnings,
    } = props;

    const { t } = useTranslations();
    const chainId = networkDefinitions[network].id;
    const [safeName] = useResolveAddressTexts([
        { address: safeAddress, chainId },
    ]);

    const date =
        transaction == null || isDraft
            ? undefined
            : formatterUtils.formatDate(transaction.submissionDate, {
                  format: DateFormat.YEAR_MONTH_DAY_TIME,
              });
    const rejectionLabel =
        date == null
            ? t(`${translationKey}.rejection`)
            : t(`${translationKey}.rejectionWithDate`, { date });

    return (
        <>
            <Card className="border border-surface-secondary p-inset-surface-flat">
                <ListItemSummary
                    avatar={
                        warnings.length > 0 ? (
                            <SafeTransactionWarningTooltip
                                warnings={warnings}
                            />
                        ) : (
                            <AvatarIcon
                                icon={
                                    isRejection
                                        ? IconType.CLOSE
                                        : IconType.BLOCKCHAIN_SMARTCONTRACT
                                }
                                responsiveSize={{ md: 'md' }}
                                variant={isRejection ? 'critical' : 'neutral'}
                            />
                        )
                    }
                    description={isRejection ? rejectionLabel : date}
                    identifier={
                        transaction == null
                            ? undefined
                            : safeTransactionUtils.getIdentifier(
                                  transaction.nonce,
                                  safeName,
                              )
                    }
                    tag={{
                        label: t(
                            `${translationKey}.status.${isDraft ? 'draft' : 'active'}`,
                        ),
                        variant: isDraft ? 'neutral' : 'info',
                    }}
                    title={
                        <AddressOutput
                            address={safeAddress}
                            chainId={chainId}
                        />
                    }
                />
            </Card>
            {warnings.map((warning) => (
                <AlertCard
                    key={warning}
                    message={t(
                        `app.safe.safeTransactionWarning.${warning}.title`,
                    )}
                    variant="warning"
                >
                    {t(
                        `app.safe.safeTransactionWarning.${warning}.description`,
                    )}
                </AlertCard>
            ))}
        </>
    );
};
