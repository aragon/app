import { useCallback } from 'react';
import { useTranslations } from '@/shared/components/translationsProvider';
import { SafeOperationError } from '../../utils/safeTransactionOperationUtils';

/**
 * Returns a function giving the step label of a failed check of a Safe operation, undefined for any other error.
 */
export const useSafeOperationErrorLabel = () => {
    const { t } = useTranslations();

    return useCallback(
        (error: unknown): string | undefined =>
            error instanceof SafeOperationError
                ? t(`app.safe.safeOperationError.${error.reason}`)
                : undefined,
        [t],
    );
};
