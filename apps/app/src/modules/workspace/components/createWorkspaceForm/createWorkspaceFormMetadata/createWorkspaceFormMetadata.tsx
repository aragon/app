import { InputText, TextArea } from '@aragon/gov-ui-kit';
import { AvatarInput } from '@/shared/components/forms/avatarInput';
import { ResourcesInput } from '@/shared/components/forms/resourcesInput';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useFormField } from '@/shared/hooks/useFormField';
import { workspaceAliasUtils } from '../../../utils/workspaceAliasUtils';
import type { ICreateWorkspaceFormMetadataData } from '../createWorkspaceFormDefinitions';

export interface ICreateWorkspaceFormMetadataProps {
    /**
     * Prefix to prepend to all the metadata form fields.
     */
    fieldPrefix?: string;
    /**
     * Stacks the resource fields, for narrow containers such as dialogs.
     */
    isStacked?: boolean;
}

// The store's limits, from one place.
const {
    maxDisplayNameLength: nameMaxLength,
    maxDescriptionLength: descriptionMaxLength,
} = workspaceAliasUtils;

export const CreateWorkspaceFormMetadata: React.FC<
    ICreateWorkspaceFormMetadataProps
> = (props) => {
    const { fieldPrefix, isStacked } = props;

    const { t } = useTranslations();

    const nameField = useFormField<ICreateWorkspaceFormMetadataData, 'name'>(
        'name',
        {
            label: t('app.workspace.createWorkspaceForm.metadata.name.label'),
            fieldPrefix,
            rules: { required: true, maxLength: nameMaxLength },
            trimOnBlur: true,
            defaultValue: '',
        },
    );

    const descriptionField = useFormField<
        ICreateWorkspaceFormMetadataData,
        'description'
    >('description', {
        label: t(
            'app.workspace.createWorkspaceForm.metadata.description.label',
        ),
        fieldPrefix,
        rules: { maxLength: descriptionMaxLength },
        trimOnBlur: true,
        sanitizeMode: 'multiline',
        defaultValue: '',
    });

    return (
        <div className="flex flex-col gap-section-wide">
            <InputText maxLength={nameMaxLength} {...nameField} />
            <AvatarInput fieldPrefix={fieldPrefix} name="avatar" />
            <TextArea
                helpText={t(
                    'app.workspace.createWorkspaceForm.metadata.description.helpText',
                )}
                isOptional={true}
                maxLength={descriptionMaxLength}
                {...descriptionField}
                value={
                    (descriptionField.value as string | null | undefined) ?? ''
                }
            />
            <ResourcesInput
                fieldPrefix={fieldPrefix}
                helpText={t(
                    'app.workspace.createWorkspaceForm.metadata.resources.helpText',
                )}
                isStacked={isStacked}
                name="resources"
            />
        </div>
    );
};
