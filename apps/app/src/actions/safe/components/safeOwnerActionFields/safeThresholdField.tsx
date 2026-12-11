'use client';

import { useEffect } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { NumberProgressInput } from '@/shared/components/forms/numberProgressInput';
import { useTranslations } from '@/shared/components/translationsProvider';
import type { ISafeActionAddOwner } from '../../types/safeActionAddOwner';

export interface ISafeThresholdFieldProps {
    /**
     * Name of the action in the form, e.g. `actions.[0]`.
     */
    fieldPrefix: string;
    /**
     * Number of owners the Safe has after the action.
     */
    total: number;
    /**
     * Threshold suggested from the owners and threshold the action starts from. The threshold follows it, as the
     * actions before change, until the user sets another one.
     */
    suggestedValue: number;
}

const translationKey = 'app.actions.safe.safeThresholdField';

/**
 * Threshold of a Safe after an owner action: between one and the number of owners it leaves. A threshold the user set
 * is kept when the owners change, e.g. after an action is moved: it shows an error when out of range rather than being
 * changed without the user knowing.
 */
export const SafeThresholdField: React.FC<ISafeThresholdFieldProps> = (
    props,
) => {
    const { fieldPrefix, total, suggestedValue } = props;

    const { t } = useTranslations();

    const fieldName = `${fieldPrefix}.threshold`;
    // Last suggestion written to the threshold: the threshold differs from it once the user changes it.
    const suggestedFieldName = `${fieldPrefix}.suggestedThreshold`;

    const threshold = useWatch<
        Record<string, ISafeActionAddOwner['threshold']>
    >({
        name: fieldName,
    });

    // Set through the form rather than as the default of the input: a default does not reach the fields watching the
    // threshold, e.g. the parameters of the action.
    const { getValues, setValue } = useFormContext();
    useEffect(() => {
        const currentValue = getValues(fieldName) as number | undefined;
        const lastSuggestedValue = getValues(suggestedFieldName) as
            | number
            | undefined;
        const followsSuggestion =
            currentValue == null || currentValue === lastSuggestedValue;

        if (followsSuggestion && currentValue !== suggestedValue) {
            setValue(fieldName, suggestedValue);
            setValue(suggestedFieldName, suggestedValue);
        }
    }, [getValues, setValue, fieldName, suggestedFieldName, suggestedValue]);

    // Rendered once the threshold is set, so the input never registers an empty value of its own.
    if (threshold == null) {
        return null;
    }

    // Bounded by the total, or by the threshold when it is above it: the input clamps a value above its maximum and
    // writes it back to the form, which would lower a threshold the user set when an earlier action removes owners.
    // Such a threshold is kept, can only be lowered, and the input's rule on the total reports it.
    const isMajority = threshold > Math.floor(total / 2);
    // Left to the input's own error when the threshold is out of range.
    const alert =
        threshold >= 1 && threshold <= total
            ? ({
                  message: t(
                      `${translationKey}.alert.${isMajority ? 'majority' : 'minority'}`,
                  ),
                  variant: isMajority ? 'success' : 'warning',
              } as const)
            : undefined;

    return (
        <NumberProgressInput
            alert={alert}
            fieldName={fieldName}
            helpText={t(`${translationKey}.helpText`)}
            label={t(`${translationKey}.label`)}
            max={Math.max(total, threshold)}
            min={1}
            total={total}
            totalLabel={t(
                total === 1
                    ? `${translationKey}.totalSingle`
                    : `${translationKey}.total`,
                { total },
            )}
            valueLabel={threshold.toString()}
        />
    );
};
