'use client';

import { AddressInput, Button, Card, InputContainer } from '@aragon/gov-ui-kit';
import { useId, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useFormField } from '@/shared/hooks/useFormField';
import { SafeActionDialogId } from '../../constants/safeActionDialogId';
import type { ISafeSelectOwnerDialogParams } from '../../dialogs/safeSelectOwnerDialog';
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
     * Help text of the field.
     */
    helpText: string;
    /**
     * Title of the dialog the owner is picked in.
     */
    dialogTitle: string;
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
 * Picks one of the owners of a Safe in a dialog: a button while none is picked, the owner and a button to change it
 * after.
 */
export const SafeOwnerSelectField: React.FC<ISafeOwnerSelectFieldProps> = (
    props,
) => {
    const {
        fieldPrefix,
        name,
        label,
        helpText,
        dialogTitle,
        owners,
        chainId,
        getStateBefore,
        isRemoved = false,
    } = props;

    const { t } = useTranslations();
    const { open } = useDialogContext();
    const { trigger } = useFormContext();
    const containerId = useId();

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

    // Text the input shows for the picked owner: its ENS name once resolved, kept for that owner only.
    const [shown, setShown] = useState<{ owner?: string; text?: string }>();
    const shownValue = shown?.owner === value ? shown?.text : value;

    // The form only validates on change once the field was touched, which a pick in a dialog never does: validate
    // again so an error of the previous owner does not stay on the new one.
    const handleOwnerSelected = (owner: string) => {
        onChange(owner);
        void trigger(`${fieldPrefix}.${name}`);
    };

    const handleOpenDialog = () => {
        const params: ISafeSelectOwnerDialogParams = {
            title: dialogTitle,
            owners,
            onOwnerSelected: handleOwnerSelected,
        };

        open(SafeActionDialogId.SELECT_OWNER, { params, stack: true });
    };

    return (
        <InputContainer
            alert={alert}
            helpText={helpText}
            id={containerId}
            label={label}
            useCustomWrapper={true}
        >
            <Card className="w-full p-inset-surface shadow-surface-sm">
                {value ? (
                    <div className="flex w-full min-w-0 items-center gap-related--8-12">
                        <AddressInput
                            chainId={chainId}
                            disabled={true}
                            key={value}
                            onChange={(text) =>
                                setShown({ owner: value, text })
                            }
                            value={shownValue}
                        />
                        <Button
                            className="shrink-0"
                            onClick={handleOpenDialog}
                            size="sm"
                            variant="tertiary"
                        >
                            {t(`${translationKey}.change`)}
                        </Button>
                    </div>
                ) : (
                    <Button
                        className="w-fit"
                        onClick={handleOpenDialog}
                        size="md"
                        variant="secondary"
                    >
                        {t(`${translationKey}.select`)}
                    </Button>
                )}
            </Card>
        </InputContainer>
    );
};
