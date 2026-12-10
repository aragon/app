'use client';

import {
    addressUtils,
    RadioCard,
    RadioGroup,
    useResolveAddressText,
} from '@aragon/gov-ui-kit';
import { useFormField } from '@/shared/hooks/useFormField';
import type { ISafeActionRemoveOwner } from '../../types/safeActionRemoveOwner';
import type { ISafeOwnerState } from '../../utils/safeOwnerActionUtils';
import { safeOwnerActionUtils } from '../../utils/safeOwnerActionUtils';

export interface ISafeOwnerSelectFieldProps {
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
     * Owners to pick from: the owners the action starts from.
     */
    owners: string[];
    /**
     * Chain ID of the Safe.
     */
    chainId: number;
    /**
     * Returns the owners and threshold the action starts from.
     */
    getStateBefore: () => ISafeOwnerState | undefined;
    /**
     * Whether the picked owner is removed, which a Safe only allows while it has another owner.
     */
    isRemoved?: boolean;
}

const translationKey = 'app.actions.safe.safeOwnerSelectField';

/**
 * Picks one of the owners of a Safe.
 */
export const SafeOwnerSelectField: React.FC<ISafeOwnerSelectFieldProps> = (
    props,
) => {
    const {
        fieldPrefix,
        name,
        label,
        owners,
        chainId,
        getStateBefore,
        isRemoved = false,
    } = props;

    const { value, onChange, alert } = useFormField<
        Record<string, ISafeActionRemoveOwner['owner']>,
        string
    >(name, {
        label,
        fieldPrefix,
        rules: {
            required: true,
            validate: (owner) => {
                const currentOwners = getStateBefore()?.owners ?? [];

                if (isRemoved && currentOwners.length <= 1) {
                    return `${translationKey}.error.lastOwner`;
                }

                // A picked owner may no longer be one, e.g. after an action before it was moved or edited.
                return (
                    safeOwnerActionUtils.isOwner(currentOwners, owner) ||
                    `${translationKey}.error.notOwner`
                );
            },
        },
    });

    return (
        <RadioGroup
            alert={alert}
            label={label}
            onValueChange={onChange}
            value={value ?? ''}
        >
            {owners.map((owner) => (
                <SafeOwnerRadioCard
                    address={owner}
                    chainId={chainId}
                    key={owner}
                />
            ))}
        </RadioGroup>
    );
};

interface ISafeOwnerRadioCardProps {
    /**
     * Address of the owner.
     */
    address: string;
    /**
     * Chain ID of the Safe.
     */
    chainId: number;
}

/**
 * Owner option, labelled with its name, or its short address when it has none, above its full address. A radio card
 * only takes text.
 */
const SafeOwnerRadioCard: React.FC<ISafeOwnerRadioCardProps> = (props) => {
    const { address, chainId } = props;

    const label = useResolveAddressText(address, chainId);

    return (
        <RadioCard
            description={addressUtils.getChecksum(address)}
            label={label}
            value={address}
        />
    );
};
