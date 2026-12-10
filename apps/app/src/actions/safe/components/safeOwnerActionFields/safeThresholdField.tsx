'use client';

import { useEffect } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { NumberProgressInput } from '@/shared/components/forms/numberProgressInput';
import { useTranslations } from '@/shared/components/translationsProvider';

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
     * Threshold set when the field is first shown.
     */
    defaultValue: number;
}

const translationKey = 'app.actions.safe.safeThresholdField';

/**
 * Threshold of a Safe after an owner action: between one and the number of owners it leaves.
 */
export const SafeThresholdField: React.FC<ISafeThresholdFieldProps> = (
    props,
) => {
    const { fieldPrefix, total, defaultValue } = props;

    const { t } = useTranslations();

    const fieldName = `${fieldPrefix}.threshold`;
    const threshold = useWatch<Record<string, number | undefined>>({
        name: fieldName,
    });

    // Set through the form rather than as the default of the input: a default does not reach the fields watching the
    // threshold, e.g. the parameters of the action.
    const { getValues, setValue } = useFormContext();
    useEffect(() => {
        if (getValues(fieldName) == null) {
            setValue(fieldName, defaultValue);
        }
    }, [getValues, setValue, fieldName, defaultValue]);

    // Keyed by the total: the input keeps the validation rules of its first render, so a new number of owners (after
    // a change to an earlier action) has to mount it again.
    return (
        <NumberProgressInput
            defaultValue={defaultValue}
            fieldName={fieldName}
            helpText={t(`${translationKey}.helpText`)}
            key={total}
            label={t(`${translationKey}.label`)}
            min={1}
            total={total}
            totalLabel={t(`${translationKey}.total`, { total })}
            valueLabel={(threshold ?? defaultValue).toString()}
        />
    );
};
