import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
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

// The value a change handler receives: an input's change event, or the value itself.
const getChangedValue = (valueOrEvent: unknown): unknown => {
    const target = (valueOrEvent as { target?: unknown } | null)?.target;

    if (target instanceof HTMLInputElement) {
        return target.type === 'checkbox' ? target.checked : target.value;
    }

    if (
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
    ) {
        return target.value;
    }

    return valueOrEvent;
};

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
// equal only to itself, so a real change is never dropped. A key set to undefined counts as absent, as `{ address }`
// and `{ address, name: undefined }` hold the same value.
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

    const { field, fieldState } = useController<TFieldValues, TName>({
        name: processedFieldName as TName,
        rules,
        ...otherOptions,
    });

    // A change that leaves the value as it is, is not a change: inputs that report their value when they mount (an
    // address input, an amount field) would otherwise validate, and so flag, a field the user has not touched yet once
    // the form was submitted. Compared with the field's value of the last committed render, so a handler kept from an
    // older render compares with the latest value. Limit: two changes in one event, before a render, compare with the
    // value before both, so a change and its revert in the same event is dropped.
    const valueRef = useRef<unknown>(field.value);
    useLayoutEffect(() => {
        valueRef.current = field.value;
    }, [field.value]);
    const { onChange: fieldOnChange } = field;
    // Stable for one field, as callers list it in effect dependencies; a new one when the field moves.
    const handleChange = useCallback(
        (...args: unknown[]) => {
            if (isEqualValue(getChangedValue(args[0]), valueRef.current)) {
                return;
            }

            fieldOnChange(...args);
        },
        [fieldOnChange],
    );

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

    const { error } = fieldState;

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
        onChange: handleChange,
        ref,
        onBlur: handleBlur as Noop,
        variant: inputVariant,
        alert,
        label: options?.label,
    };
};
