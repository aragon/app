import { useCallback, useMemo, useRef } from 'react';
import {
    type FieldPath,
    type FieldValues,
    type Noop,
    useController,
} from 'react-hook-form';
import { match } from 'ts-pattern';
import { useTranslations } from '@/shared/components/translationsProvider';
import {
    sanitizePlainText,
    sanitizePlainTextMultiline,
} from '@/shared/security';
import type {
    IUseFormFieldOptions,
    IUseFormFieldReturn,
} from './useFormField.api';

// An array or a plain object: the values compared by their entries.
const isPlainValue = (value: unknown): value is object => {
    if (Array.isArray(value)) {
        return true;
    }

    if (typeof value !== 'object' || value == null) {
        return false;
    }

    const prototype: unknown = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
};

// Equal values: the same value, or arrays and plain objects with equal entries. Any other object (a Date, a File) is
// equal only to itself. A key set to undefined counts as absent, as `{ address }` and `{ address, name: undefined }`
// hold the same value.
const isEqualValue = (first: unknown, second: unknown): boolean => {
    if (Object.is(first, second)) {
        return true;
    }

    if (
        !isPlainValue(first) ||
        !isPlainValue(second) ||
        Array.isArray(first) !== Array.isArray(second)
    ) {
        return false;
    }

    const definedEntries = (value: object) =>
        Object.entries(value).filter(([, entry]) => entry !== undefined);
    const firstEntries = definedEntries(first);
    const secondValues = Object.fromEntries(definedEntries(second));

    return (
        firstEntries.length === Object.keys(secondValues).length &&
        firstEntries.every(
            ([key, value]) =>
                key in secondValues && isEqualValue(value, secondValues[key]),
        )
    );
};

export const useFormField = <
    TFieldValues extends FieldValues = never,
    TName extends FieldPath<TFieldValues> = never,
>(
    name: TName,
    options?: IUseFormFieldOptions<TFieldValues, TName>,
): IUseFormFieldReturn<TFieldValues, TName> => {
    const { t } = useTranslations();

    const {
        label,
        fieldPrefix,
        rules,
        trimOnBlur,
        alertValue: alertValueProp,
        sanitizeMode = 'singleline',
        sanitizeOnBlur = false,
        ...otherOptions
    } = options ?? {};

    const processedFieldName = fieldPrefix ? `${fieldPrefix}.${name}` : name;

    const { field, fieldState, formState } = useController<TFieldValues, TName>(
        {
            name: processedFieldName as TName,
            rules,
            ...otherOptions,
        },
    );

    // A field shows its error only once someone could have acted on it: the user touched it or changed its value, or a
    // submit (Next, Publish, Simulate) ran since the field appeared. A field just added, such as a new action's, shows
    // none, even when an input reports its value on mount and so validates it. "Changed" compares with the value of the
    // field's first render, so a value an effect fills right after mount counts as changed. The error itself is kept: a
    // submit still stops on it and shows it, and a check that another field triggers shows once one of these holds.
    const { submitCount } = formState;
    const appearedRef = useRef({ value: field.value as unknown, submitCount });
    // A reset of the submit state, such as a wizard's after each step, counts the submits from 0 again: so does the field.
    if (submitCount < appearedRef.current.submitCount) {
        appearedRef.current.submitCount = submitCount;
    }
    // Read always, so react-hook-form renders the field again when its error changes, shown or not.
    const fieldError = fieldState.error;
    const isErrorShown =
        fieldState.isTouched ||
        submitCount > appearedRef.current.submitCount ||
        !isEqualValue(field.value, appearedRef.current.value);

    const handleBlur = (
        event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
        if (!sanitizeOnBlur) {
            field.onBlur();
            return;
        }

        const rawValue = event.target.value;
        const baseValue = trimOnBlur ? rawValue.trim() : rawValue;
        const processedValue =
            sanitizeMode === 'none'
                ? baseValue
                : sanitizeMode === 'multiline'
                  ? sanitizePlainTextMultiline(baseValue)
                  : sanitizePlainText(baseValue);
        field.onChange(processedValue);
        field.onBlur();
    };

    // Gives react-hook-form the field's element, and marks it with the field's path: react-hook-form keeps only a proxy
    // of it, and `formErrorUtils` finds a field with an error on the page by this mark (or its `name`).
    const { ref: fieldRef } = field;
    const ref = useCallback(
        (element: HTMLElement | null) => {
            fieldRef(element);

            // A component may hand over an imperative handle rather than its element: only an element is marked.
            if (element instanceof HTMLElement) {
                element.setAttribute('data-form-field', processedFieldName);
            }
        },
        [fieldRef, processedFieldName],
    );

    const error = isErrorShown ? fieldError : undefined;

    const inputVariant = error != null ? 'critical' : 'default';

    const alert = useMemo(() => {
        if (error?.type == null && error?.message == null) {
            return undefined;
        }

        const alertMessageKey = `app.shared.formField.error.${error.type}`;
        const alertValue = match(error.type)
            .with('min', () => rules?.min)
            .with('max', () => rules?.max)
            .with('minLength', () => rules?.minLength)
            .with('maxLength', () => rules?.maxLength)
            .otherwise(() => undefined);
        const alertMessageParams = {
            name: label ?? name,
            value: alertValue?.toString(),
        };

        const alertMessage =
            error.message != null && error.message.length > 0
                ? t(error.message, alertValueProp)
                : t(alertMessageKey, alertMessageParams);

        return { message: alertMessage, variant: 'critical' as const };
    }, [error, rules, label, alertValueProp, t, name]);

    return {
        ...field,
        ref,
        onBlur: handleBlur as Noop,
        variant: inputVariant,
        alert,
        label: options?.label,
    };
};
