import { useCallback } from 'react';
import {
    type FieldErrors,
    type FieldPath,
    type FieldValues,
    useFormContext,
} from 'react-hook-form';
import { formErrorUtils } from '@/shared/utils/formErrorUtils';

// The paths of the fields that hold an error in an error tree, such as `actions.1.receiver`. An error of a whole list
// (`root`) belongs to no field.
const getErrorPaths = (error: unknown, path: string): string[] => {
    if (error == null || typeof error !== 'object') {
        return [];
    }

    // A field's error has a type; a node of the tree may hold a field named `type`.
    if (typeof (error as { type?: unknown }).type === 'string') {
        return [path];
    }

    return Object.entries(error)
        .filter(([key]) => key !== 'root')
        .flatMap(([key, value]) =>
            getErrorPaths(value, path === '' ? key : `${path}.${key}`),
        );
};

export interface IRunIfValidParams<TFormData extends FieldValues> {
    /**
     * Fields to check, such as `['actions']` for downloading or simulating the actions. The whole form is checked as on
     * submit when left out, and the form counts as submitted.
     */
    fields?: FieldPath<TFormData>[];
    /**
     * What to run once the fields are valid, with the values of the form.
     */
    onValid: (values: TFormData) => unknown;
    /**
     * Called with the errors when a field is invalid, after they show.
     */
    onInvalid?: (errors: FieldErrors<TFormData>) => void;
    /**
     * Where to look for the first error to take the user to.
     * @default document
     */
    container?: Element | Document;
}

/**
 * Checks the given fields of the surrounding form, then runs an action; or, with any error, shows the errors and takes
 * the user to the first one. The one way to check a form before acting on it: next, publish, download, simulate.
 */
export const useRunIfValid = <
    TFormData extends FieldValues = FieldValues,
>() => {
    const { handleSubmit, trigger, getValues, getFieldState, setValue } =
        useFormContext<TFormData>();

    return useCallback(
        async (params: IRunIfValidParams<TFormData>) => {
            const { fields, onValid, onInvalid, container = document } = params;

            const showErrors = (errors: FieldErrors<TFormData>) => {
                onInvalid?.(errors);
                // After the errors render, which moves the fields.
                window.requestAnimationFrame(() =>
                    formErrorUtils.focusFirstError(errors, container),
                );
            };

            if (fields == null) {
                await handleSubmit(onValid, showErrors)();
                return;
            }

            if (await trigger(fields)) {
                await onValid(getValues());
                return;
            }

            // The errors of the checked fields only, as the form holds them now (a `formState` read here would be the
            // last render's).
            const errors = Object.fromEntries(
                fields.map((field) => [field, getFieldState(field).error]),
            ) as FieldErrors<TFormData>;

            // A check the user asked for counts as acting on the fields with an error, as a submit does: they show it.
            // Each keeps its value.
            for (const path of getErrorPaths(
                errors,
                '',
            ) as FieldPath<TFormData>[]) {
                setValue(path, getValues(path), { shouldTouch: true });
            }

            showErrors(errors);
        },
        [handleSubmit, trigger, getValues, getFieldState, setValue],
    );
};
