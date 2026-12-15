'use client';

import { AddressInput } from '@aragon/gov-ui-kit';
import { useRef, useState } from 'react';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useFormField } from '@/shared/hooks/useFormField';
import type { ISafeActionAddOwner } from '../../types/safeActionAddOwner';
import type { ISafeOwnerState } from '../../utils/safeOwnerActionUtils';
import { safeOwnerActionUtils } from '../../utils/safeOwnerActionUtils';

export interface ISafeNewOwnerFieldProps {
    /**
     * Name of the action in the form, e.g. `actions.[0]`.
     */
    fieldPrefix: string;
    /**
     * Name of the field on the action.
     */
    name: string;
    /**
     * Label of the field.
     */
    label: string;
    /**
     * Help text of the field.
     */
    helpText: string;
    /**
     * Address of the Safe the owner is added to.
     */
    safeAddress: string;
    /**
     * Chain ID of the Safe.
     */
    chainId: number;
    /**
     * Returns the owners and threshold the action starts from.
     */
    getStateBefore: () => ISafeOwnerState | undefined;
}

const translationKey = 'app.actions.safe.safeNewOwnerField';

/**
 * Address of an owner to add to a Safe, checked as the Safe contract checks it against the owners the action starts
 * from.
 */
export const SafeNewOwnerField: React.FC<ISafeNewOwnerFieldProps> = (props) => {
    const {
        fieldPrefix,
        name,
        label,
        helpText,
        safeAddress,
        chainId,
        getStateBefore,
    } = props;

    const { t } = useTranslations();

    // Latest text of the input. The form value is empty both when the input is empty and when its text is not a valid
    // address or ENS name, so the rule reads this to tell them apart: empty is "mandatory", any other text "invalid".
    // Not set for an owner already in the form on first render: that one has an address, so it is never "empty".
    const inputRef = useRef<string | undefined>(undefined);

    const {
        onChange: onOwnerChange,
        value: owner,
        ...ownerField
    } = useFormField<Record<string, ISafeActionAddOwner['owner']>, string>(
        name,
        {
            label,
            fieldPrefix,
            alertValue: { name: label },
            rules: {
                validate: (value) => {
                    if (value?.address == null && !inputRef.current) {
                        return 'app.shared.formField.error.required';
                    }

                    const owners = getStateBefore()?.owners ?? [];
                    const error = safeOwnerActionUtils.getNewOwnerError(
                        value?.address,
                        owners,
                        safeAddress,
                    );

                    return error == null || `${translationKey}.error.${error}`;
                },
            },
        },
    );

    const [ownerInput, setOwnerInput] = useState<string | undefined>(
        owner?.address,
    );

    const handleInputChange = (input?: string) => {
        inputRef.current = input;
        setOwnerInput(input);
    };

    return (
        <AddressInput
            chainId={chainId}
            helpText={helpText}
            onAccept={onOwnerChange}
            onChange={handleInputChange}
            placeholder={t(`${translationKey}.placeholder`)}
            value={ownerInput}
            {...ownerField}
        />
    );
};
