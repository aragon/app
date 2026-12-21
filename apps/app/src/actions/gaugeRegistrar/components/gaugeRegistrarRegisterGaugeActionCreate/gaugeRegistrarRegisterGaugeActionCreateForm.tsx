'use client';

import {
    AddressInput,
    addressUtils,
    type ICompositeAddress,
    type IInputFileAvatarValue,
    InputText,
    RadioCard,
    RadioGroup,
    TextArea,
} from '@aragon/gov-ui-kit';
import { useState } from 'react';
import { AvatarInput } from '@/shared/components/forms/avatarInput';
import {
    type IResourcesInputResource,
    ResourcesInput,
} from '@/shared/components/forms/resourcesInput';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useFormField } from '@/shared/hooks/useFormField';
import { GaugeIncentiveType } from '../../types/enum/gaugeIncentiveType';
import { GaugeRegistrarActiveVotingAlert } from '../gaugeRegistrarActiveVotingAlert';

export interface IGaugeRegistrarRegisterGaugeActionCreateFormProps {
    /**
     * Prefix to prepend to all the form fields.
     */
    fieldPrefix: string;
    /**
     * Chain id used for contextual block explorer links.
     */
    chainId?: number;
}

export interface IGaugeRegistrarRegisterGaugeFormData {
    /**
     * Name of the gauge.
     */
    name: string;
    /**
     * Avatar of the gauge.
     */
    avatar?: IInputFileAvatarValue;
    /**
     * Description of the gauge.
     */
    description: string;
    /**
     * Resources related to the gauge.
     */
    resources: IResourcesInputResource[];
    /**
     * The market's qiToken address.
     */
    qiTokenAddress?: ICompositeAddress;
    /**
     * The incentive type (0 for Supply, 1 for Borrow).
     */
    incentiveType?: GaugeIncentiveType;
    /**
     * The address of the associated reward controller contract.
     */
    rewardControllerAddress?: ICompositeAddress;
}

const nameMaxLength = 128;
const descriptionMaxLength = 480;

export const GaugeRegistrarRegisterGaugeActionCreateForm: React.FC<
    IGaugeRegistrarRegisterGaugeActionCreateFormProps
> = (props) => {
    const { fieldPrefix, chainId } = props;
    const { t } = useTranslations();

    const { value: nameValue, ...nameFieldRest } = useFormField<
        IGaugeRegistrarRegisterGaugeFormData,
        'name'
    >('name', {
        label: t(
            'app.actions.gaugeRegistrar.gaugeRegistrarRegisterGaugeActionCreateForm.name.label',
        ),
        fieldPrefix,
        rules: { required: true, maxLength: nameMaxLength },
        trimOnBlur: true,
    });

    const { value: descriptionValue, ...descriptionFieldRest } = useFormField<
        IGaugeRegistrarRegisterGaugeFormData,
        'description'
    >('description', {
        label: t(
            'app.actions.gaugeRegistrar.gaugeRegistrarRegisterGaugeActionCreateForm.description.label',
        ),
        fieldPrefix,
        rules: { required: true, maxLength: descriptionMaxLength },
        trimOnBlur: true,
    });

    const {
        onChange: onQiTokenAddressChange,
        value: qiTokenAddress,
        ...qiTokenAddressField
    } = useFormField<IGaugeRegistrarRegisterGaugeFormData, 'qiTokenAddress'>(
        'qiTokenAddress',
        {
            label: t(
                'app.actions.gaugeRegistrar.gaugeRegistrarRegisterGaugeActionCreateForm.qiToken.label',
            ),
            rules: {
                required: true,
                validate: (value) => addressUtils.isAddress(value?.address),
            },
            fieldPrefix,
            sanitizeOnBlur: false,
        },
    );

    const [qiTokenAddressInput, setQiTokenAddressInput] = useState<
        string | undefined
    >(qiTokenAddress?.address);

    const {
        onChange: onIncentiveTypeChangeRaw,
        value: incentiveType,
        ...incentiveTypeField
    } = useFormField<IGaugeRegistrarRegisterGaugeFormData, 'incentiveType'>(
        'incentiveType',
        {
            label: t(
                'app.actions.gaugeRegistrar.gaugeRegistrarRegisterGaugeActionCreateForm.incentive.label',
            ),
            defaultValue: GaugeIncentiveType.SUPPLY,
            rules: { required: true },
            fieldPrefix,
        },
    );

    // Convert string value from RadioGroup to numeric enum
    const onIncentiveTypeChange = (value: string) => {
        onIncentiveTypeChangeRaw(Number(value) as GaugeIncentiveType);
    };

    const {
        onChange: onRewardControllerAddressChange,
        value: rewardControllerAddress,
        ...rewardControllerAddressField
    } = useFormField<
        IGaugeRegistrarRegisterGaugeFormData,
        'rewardControllerAddress'
    >('rewardControllerAddress', {
        label: t(
            'app.actions.gaugeRegistrar.gaugeRegistrarRegisterGaugeActionCreateForm.rewardController.label',
        ),
        rules: {
            required: true,
            validate: (value) => addressUtils.isAddress(value?.address),
        },
        fieldPrefix,
        sanitizeOnBlur: false,
    });

    const [rewardControllerAddressInput, setRewardControllerAddressInput] =
        useState<string | undefined>(rewardControllerAddress?.address);

    return (
        <div className="flex flex-col gap-section-wide">
            <InputText
                helpText={t(
                    'app.actions.gaugeRegistrar.gaugeRegistrarRegisterGaugeActionCreateForm.name.helpText',
                )}
                maxLength={nameMaxLength} // explicit default because defaultValue didn't work (as per docs, it works only when form is initialized with useForm).
                value={nameValue || ''}
                {...nameFieldRest}
            />
            <AvatarInput fieldPrefix={fieldPrefix} name="avatar" />
            <TextArea
                helpText={t(
                    'app.actions.gaugeRegistrar.gaugeRegistrarRegisterGaugeActionCreateForm.description.helpText',
                )}
                maxLength={descriptionMaxLength}
                value={descriptionValue || ''}
                {...descriptionFieldRest}
            />
            <ResourcesInput
                fieldPrefix={fieldPrefix}
                helpText={t(
                    'app.actions.gaugeRegistrar.gaugeRegistrarRegisterGaugeActionCreateForm.resources.helpText',
                )}
                name="resources"
            />
            <AddressInput
                chainId={chainId}
                helpText={t(
                    'app.actions.gaugeRegistrar.gaugeRegistrarRegisterGaugeActionCreateForm.qiToken.helpText',
                )}
                // A token contract, never an account: no address book.
                hidePicker={true}
                onAccept={onQiTokenAddressChange}
                onChange={setQiTokenAddressInput}
                placeholder={t(
                    'app.actions.gaugeRegistrar.gaugeRegistrarRegisterGaugeActionCreateForm.qiToken.placeholder',
                )}
                value={qiTokenAddressInput}
                {...qiTokenAddressField}
            />
            <RadioGroup
                className="flex gap-group md:!flex-row"
                helpText={t(
                    'app.actions.gaugeRegistrar.gaugeRegistrarRegisterGaugeActionCreateForm.incentive.helpText',
                )}
                onValueChange={onIncentiveTypeChange}
                value={
                    incentiveType != null ? String(incentiveType) : undefined
                }
                {...incentiveTypeField}
            >
                <RadioCard
                    className="min-w-0"
                    label={t(
                        'app.actions.gaugeRegistrar.gaugeRegistrarRegisterGaugeActionCreateForm.incentive.supplyLabel',
                    )}
                    value={String(GaugeIncentiveType.SUPPLY)}
                />
                <RadioCard
                    className="min-w-0"
                    label={t(
                        'app.actions.gaugeRegistrar.gaugeRegistrarRegisterGaugeActionCreateForm.incentive.borrowLabel',
                    )}
                    value={String(GaugeIncentiveType.BORROW)}
                />
            </RadioGroup>
            <AddressInput
                chainId={chainId}
                helpText={t(
                    'app.actions.gaugeRegistrar.gaugeRegistrarRegisterGaugeActionCreateForm.rewardController.helpText',
                )}
                // A protocol contract (the reward controller), never an account: no address book.
                hidePicker={true}
                onAccept={onRewardControllerAddressChange}
                onChange={setRewardControllerAddressInput}
                placeholder={t(
                    'app.actions.gaugeRegistrar.gaugeRegistrarRegisterGaugeActionCreateForm.rewardController.placeholder',
                )}
                value={rewardControllerAddressInput}
                {...rewardControllerAddressField}
            />
            <GaugeRegistrarActiveVotingAlert />
        </div>
    );
};
