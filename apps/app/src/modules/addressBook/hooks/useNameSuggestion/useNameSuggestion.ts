'use client';

import { useResolveAddress, validateName } from '@aragon/gov-ui-kit';
import { useEffect } from 'react';
import type {
    FieldValues,
    Path,
    PathValue,
    UseFormReturn,
} from 'react-hook-form';
import { workspaceAliasUtils } from '@/modules/workspace/utils/workspaceAliasUtils';

export interface IUseNameSuggestionParams<TForm extends FieldValues> {
    /**
     * The form holding the name field.
     */
    form: Pick<
        UseFormReturn<TForm>,
        'getValues' | 'getFieldState' | 'setValue'
    >;
    /**
     * The name field.
     */
    fieldName: Path<TForm>;
    /**
     * The address to name; none suggests nothing.
     */
    address?: string;
    /**
     * The network of the address.
     */
    chainId?: number;
}

/**
 * Starts an empty, untouched name field from the first name the address has that is not yours (another workspace, a
 * DAO, ENS), editable, its spaces tidied as the form saves them. A name that fails the rules even so is skipped.
 */
export const useNameSuggestion = <TForm extends FieldValues>(
    params: IUseNameSuggestionParams<TForm>,
) => {
    const { form, fieldName, address, chainId } = params;
    const { getValues, getFieldState, setValue } = form;

    const { names } = useResolveAddress(address, chainId, { full: true });
    const suggestedName = names
        .filter((resolved) => resolved.source !== 'workspace')
        .map((resolved) => workspaceAliasUtils.tidyName(resolved.label))
        .find((label) => validateName(label).ok);

    useEffect(() => {
        if (
            suggestedName != null &&
            !getValues(fieldName) &&
            !getFieldState(fieldName).isDirty
        ) {
            setValue(
                fieldName,
                suggestedName as PathValue<TForm, Path<TForm>>,
                {
                    shouldValidate: true,
                },
            );
        }
    }, [suggestedName, fieldName, getValues, getFieldState, setValue]);
};
