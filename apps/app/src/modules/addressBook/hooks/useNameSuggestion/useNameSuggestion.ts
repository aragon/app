'use client';

import {
    addressUtils,
    canBeTitle,
    useResolveAddress,
    validateName,
} from '@aragon/gov-ui-kit';
import { useEffect } from 'react';
import type {
    FieldValues,
    Path,
    PathValue,
    UseFormReturn,
} from 'react-hook-form';
import { useSmartContractAbi } from '@/modules/governance/api/smartContractService';
import { workspaceAliasUtils } from '@/modules/workspace/utils/workspaceAliasUtils';
import type { Network } from '@/shared/api/daoService';
import { networkUtils } from '@/shared/utils/networkUtils';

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
 * Starts an empty, untouched name field from the first name the address has that is not yours (a DAO or plugin, ENS),
 * else the name of its verified contract on its network, editable, its spaces tidied as the form saves them. A name
 * from another workspace is never suggested: it is only evidence (`canBeTitle`), and saving it would make it yours. A
 * name that fails the rules even so is skipped. It waits for the address book's lookups, so a slower ENS name still
 * comes before the contract name.
 */
export const useNameSuggestion = <TForm extends FieldValues>(
    params: IUseNameSuggestionParams<TForm>,
) => {
    const { form, fieldName, address, chainId } = params;
    const { getValues, getFieldState, setValue } = form;

    const { names, isLoading } = useResolveAddress(address, chainId, {
        full: true,
    });
    const toSuggestion = (label?: string) => {
        const name =
            label == null ? undefined : workspaceAliasUtils.tidyName(label);

        return name != null && validateName(name).ok ? name : undefined;
    };
    const resolvedName = names
        .filter(
            (resolved) =>
                resolved.source !== 'workspace' && canBeTitle(resolved),
        )
        .map((resolved) => toSuggestion(resolved.label))
        .find((name) => name != null);

    // The verified contract name, asked only when nothing else names the address.
    const network =
        chainId == null ? undefined : networkUtils.getNetworkByChainId(chainId);
    const { data: contractAbi } = useSmartContractAbi(
        { urlParams: { network: network as Network, address: address ?? '' } },
        {
            enabled:
                !isLoading &&
                resolvedName == null &&
                network != null &&
                addressUtils.isAddress(address),
            retry: false,
        },
    );
    const suggestedName = isLoading
        ? undefined
        : (resolvedName ?? toSuggestion(contractAbi?.name));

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
