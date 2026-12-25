import { AvatarIcon, IconType, Tooltip } from '@aragon/gov-ui-kit';
import type { ReactNode } from 'react';
import { useTranslations } from '@/shared/components/translationsProvider';
import type { SafeTransactionWarning } from '../../utils/safeTransactionWarningUtils';

export interface ISafeTransactionWarningTooltipProps {
    /**
     * Warnings to name, at least one.
     */
    warnings: SafeTransactionWarning[];
    /**
     * Element the tooltip explains. Defaults to the warning icon that takes the place of the icon of a transaction.
     */
    children?: ReactNode;
}

/**
 * Says why a Safe transaction needs caution, on hover.
 */
export const SafeTransactionWarningTooltip: React.FC<
    ISafeTransactionWarningTooltipProps
> = (props) => {
    const { warnings, children } = props;

    const { t } = useTranslations();
    const label = warnings
        .map((warning) => t(`app.safe.safeTransactionWarning.${warning}.label`))
        .join('. ');

    return (
        <Tooltip content={label} triggerAsChild={true}>
            {children ?? (
                <span aria-label={label} className="inline-flex" role="img">
                    <AvatarIcon
                        icon={IconType.WARNING}
                        responsiveSize={{ md: 'md' }}
                        variant="warning"
                    />
                </span>
            )}
        </Tooltip>
    );
};
