'use client';

import { AlertInline } from '@aragon/gov-ui-kit';
import { useTranslations } from '@/shared/components/translationsProvider';

export interface ISafeOwnersStatusProps {
    /**
     * Whether the owners of the Safe could not be read.
     */
    isError: boolean;
}

/**
 * Shown instead of a Safe owner action while the owners of the Safe load, or when they cannot be read.
 */
export const SafeOwnersStatus: React.FC<ISafeOwnersStatusProps> = (props) => {
    const { isError } = props;

    const { t } = useTranslations();

    return (
        <AlertInline
            message={t(
                `app.actions.safe.safeOwnersStatus.${isError ? 'error' : 'loading'}`,
            )}
            variant={isError ? 'critical' : 'info'}
        />
    );
};
