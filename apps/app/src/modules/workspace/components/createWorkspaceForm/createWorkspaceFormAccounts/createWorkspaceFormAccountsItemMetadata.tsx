import { Heading, InputText, TextArea } from '@aragon/gov-ui-kit';
import { useFormContext, useWatch } from 'react-hook-form';
import { useNameSuggestion } from '@/modules/addressBook/hooks/useNameSuggestion';
import type { Network } from '@/shared/api/daoService';
import { AvatarInput } from '@/shared/components/forms/avatarInput';
import { ResourcesInput } from '@/shared/components/forms/resourcesInput';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useFormField } from '@/shared/hooks/useFormField';
import { workspaceAliasUtils } from '../../../utils/workspaceAliasUtils';

export interface ICreateWorkspaceFormAccountsItemMetadataProps {
    /**
     * Name of the metadata field of the account, e.g. `accounts.0.metadata`.
     */
    name: string;
}

type AccountMetadataBaseForm = Record<string, string>;

// The store's limits, from one place.
const {
    maxDisplayNameLength: nameMaxLength,
    maxDescriptionLength: descriptionMaxLength,
} = workspaceAliasUtils;

/**
 * Optional metadata fields of a workspace account. Only rendered when the user opens the metadata section, so that
 * accounts without metadata register no metadata fields at all.
 */
export const CreateWorkspaceFormAccountsItemMetadata: React.FC<
    ICreateWorkspaceFormAccountsItemMetadataProps
> = (props) => {
    const { name } = props;

    const { t } = useTranslations();
    const form = useFormContext();
    // The account the block describes: `accounts.0` of `accounts.0.metadata`.
    const accountName = name.slice(0, name.lastIndexOf('.'));
    const [address, network] = useWatch({
        name: [`${accountName}.address`, `${accountName}.network`],
    }) as [string | undefined, Network | undefined];

    // The name starts from the first name the address has that is not yours.
    useNameSuggestion({
        form,
        fieldName: `${name}.name`,
        address,
        chainId: network == null ? undefined : networkDefinitions[network].id,
    });

    const nameField = useFormField<AccountMetadataBaseForm, string>(
        `${name}.name`,
        {
            label: t(
                'app.workspace.createWorkspaceForm.accounts.metadata.name.label',
            ),
            rules: { required: true, maxLength: nameMaxLength },
            trimOnBlur: true,
            defaultValue: '',
        },
    );

    const descriptionField = useFormField<AccountMetadataBaseForm, string>(
        `${name}.description`,
        {
            label: t(
                'app.workspace.createWorkspaceForm.accounts.metadata.description.label',
            ),
            rules: { maxLength: descriptionMaxLength },
            trimOnBlur: true,
            sanitizeMode: 'multiline',
            defaultValue: '',
        },
    );

    return (
        <div className="flex flex-col gap-section border-t border-surface-secondary pt-inset-surface-flat--fixed-16">
            <Heading as="h4" typeClassName="type-supporting">
                {t('app.workspace.createWorkspaceForm.accounts.metadata.title')}
            </Heading>
            <AvatarInput fieldPrefix={name} name="avatar" />
            <InputText maxLength={nameMaxLength} {...nameField} />
            <TextArea
                isOptional={true}
                maxLength={descriptionMaxLength}
                {...descriptionField}
                value={
                    (descriptionField.value as string | null | undefined) ?? ''
                }
            />
            <ResourcesInput
                fieldPrefix={name}
                helpText={t(
                    'app.workspace.createWorkspaceForm.accounts.metadata.resources.helpText',
                )}
                name="resources"
            />
        </div>
    );
};
