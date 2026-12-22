'use client';

import { AlertInline } from '@aragon/gov-ui-kit';
import { useTranslations } from '@/shared/components/translationsProvider';

export interface ISafeOwnersStatusProps {
    /**
     * Whether the owners of the Safe could not be read.
     */
    isError: boolean;
    /**
     * Index of the Safe owner action before this one that the Safe would reject, which the owners this action starts
     * from depend on.
     */
    invalidActionIndex?: number;
}

const translationKey = 'app.actions.safe.safeOwnersStatus';

/**
 * Shown instead of a Safe owner action while the owners of the Safe load, when they cannot be read, or while an owner
 * action before it cannot run.
 */
export const SafeOwnersStatus: React.FC<ISafeOwnersStatusProps> = (props) => {
    const { isError, invalidActionIndex } = props;

    const { t } = useTranslations();

    if (invalidActionIndex != null) {
        return (
            <AlertInline
                message={t(`${translationKey}.invalidAction`, {
                    number: invalidActionIndex + 1,
                })}
                variant="warning"
            />
        );
    }

    return (
        <AlertInline
            message={t(`${translationKey}.${isError ? 'error' : 'loading'}`)}
            variant={isError ? 'critical' : 'info'}
        />
    );
};
