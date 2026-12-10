'use client';

import {
    Button,
    Card,
    DefinitionList,
    HashOutput,
    IconType,
    InputContainer,
    InputText,
    TextArea,
} from '@aragon/gov-ui-kit';
import { useCallback, useRef } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { CapitalFlowDaoSlotId } from '@/modules/capitalFlow/constants/moduleDaoSlots';
import type { IAsset } from '@/modules/finance/api/financeService';
import { AssetInput } from '@/modules/finance/components/assetInput';
import { useDao } from '@/shared/api/daoService';
import {
    type IResourcesInputResource,
    ResourcesInput,
} from '@/shared/components/forms/resourcesInput';
import { PluginSingleComponent } from '@/shared/components/pluginSingleComponent';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useFormField } from '@/shared/hooks/useFormField';
import { useCapitalDistributorCampaignUpload } from '../../hooks';
import { CapitalDistributorCampaignPayoutField } from './capitalDistributorCampaignPayoutField';
import { CapitalDistributorCampaignScheduleField } from './capitalDistributorCampaignScheduleField';

export interface ICapitalDistributorCreateCampaignActionCreateFormProps {
    /**
     * Prefix for form fields.
     */
    fieldPrefix: string;
    /**
     * DAO ID for asset selection.
     */
    daoId: string;
}

export enum CampaignScheduleType {
    OPEN_ENDED = 'OPEN_ENDED',
    SCHEDULED = 'SCHEDULED',
}

export enum CampaignPayoutType {
    DEFAULT = 'DEFAULT',
    VE_LOCK_ENCODER = 'VE_LOCK_ENCODER',
}

export interface ICapitalDistributorCreateCampaignFormData {
    /**
     * Asset selected for a campaign.
     */
    asset: IAsset;
    /**
     * Title of the campaign.
     */
    title: string;
    /**
     * Description of the campaign.
     */
    description?: string;
    /**
     * Resources related to the campaign.
     */
    resources: IResourcesInputResource[];
    /**
     * Merkle tree information generated from the uploaded distribution file.
     */
    merkleTreeInfo: {
        merkleRoot: string;
        totalMembers: number;
        fileName: string;
    };
    /**
     * Payout type of the campaign.
     */
    payoutType?: CampaignPayoutType;
    /**
     * Schedule type of the campaign.
     */
    scheduleType?: CampaignScheduleType;
    /**
     * Start time mode for scheduled campaigns.
     */
    startTimeMode?: 'now' | 'fixed';
    /**
     * Start time fixed date for scheduled campaigns.
     */
    startTimeFixed?: { date: string; time: string };
    /**
     * End time mode for scheduled campaigns.
     */
    endTimeMode?: 'duration' | 'fixed';
    /**
     * End time duration for scheduled campaigns.
     */
    endTimeDuration?: { days: number; hours: number; minutes: number };
    /**
     * End time fixed date for scheduled campaigns.
     */
    endTimeFixed?: { date: string; time: string };
}

const titleMaxLength = 128;
const descriptionMaxLength = 480;

export const CapitalDistributorCreateCampaignActionCreateForm: React.FC<
    ICapitalDistributorCreateCampaignActionCreateFormProps
> = (props) => {
    const { fieldPrefix, daoId } = props;
    const { t } = useTranslations();
    const { setValue } = useFormContext();

    const { data: dao } = useDao({ urlParams: { id: daoId } });

    const { value: titleValue, ...titleFieldRest } = useFormField<
        ICapitalDistributorCreateCampaignFormData,
        'title'
    >('title', {
        label: t(
            'app.actions.capitalDistributor.capitalDistributorCreateCampaignActionCreateForm.title.label',
        ),
        fieldPrefix,
        rules: { required: true, maxLength: titleMaxLength },
        trimOnBlur: true,
    });

    const { value: descriptionValue, ...descriptionFieldRest } = useFormField<
        ICapitalDistributorCreateCampaignFormData,
        'description'
    >('description', {
        label: t(
            'app.actions.capitalDistributor.capitalDistributorCreateCampaignActionCreateForm.description.label',
        ),
        fieldPrefix,
        rules: { maxLength: descriptionMaxLength },
        trimOnBlur: true,
    });

    const { alert: merkleTreeInfoAlert, ref: merkleTreeInfoRef } = useFormField<
        ICapitalDistributorCreateCampaignFormData,
        'merkleTreeInfo'
    >('merkleTreeInfo', {
        label: t(
            'app.actions.capitalDistributor.capitalDistributorCreateCampaignActionCreateForm.jsonUpload.label',
        ),
        fieldPrefix,
        rules: { required: true },
    });

    const merkleTreeInfo = useWatch<
        Record<
            string,
            ICapitalDistributorCreateCampaignFormData['merkleTreeInfo']
        >
    >({
        name: `${fieldPrefix}.merkleTreeInfo`,
    });

    const selectedAsset = useWatch<
        Record<string, ICapitalDistributorCreateCampaignFormData['asset']>
    >({
        name: `${fieldPrefix}.asset`,
    });

    const handleUploadComplete = useCallback(
        (info: {
            merkleRoot: string;
            totalMembers: number;
            fileName: string;
        }) => {
            setValue(`${fieldPrefix}.merkleTreeInfo`, info, {
                shouldValidate: true,
            });
        },
        [fieldPrefix, setValue],
    );

    const { upload } = useCapitalDistributorCampaignUpload({
        daoId,
        onComplete: handleUploadComplete,
    });

    const fileUploadInputRef = useRef<HTMLInputElement | null>(null);

    const handleJsonUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];

        if (file) {
            upload(file);
        }

        event.target.value = '';
    };

    return (
        <div className="flex w-full flex-col gap-section-wide">
            <InputText
                maxLength={titleMaxLength}
                value={titleValue || ''}
                {...titleFieldRest}
            />

            <TextArea
                helpText={t(
                    'app.actions.capitalDistributor.capitalDistributorCreateCampaignActionCreateForm.description.helpText',
                )}
                isOptional={true}
                maxLength={descriptionMaxLength}
                value={descriptionValue || ''}
                {...descriptionFieldRest}
            />

            <ResourcesInput
                fieldPrefix={fieldPrefix}
                helpText={t(
                    'app.actions.capitalDistributor.capitalDistributorCreateCampaignActionCreateForm.resources.helpText',
                )}
                name="resources"
            />

            <InputContainer
                helpText={t(
                    'app.actions.capitalDistributor.capitalDistributorCreateCampaignActionCreateForm.asset.helpText',
                )}
                id="campaignAsset"
                label={t(
                    'app.actions.capitalDistributor.capitalDistributorCreateCampaignActionCreateForm.asset.label',
                )}
                useCustomWrapper={true}
            >
                <AssetInput
                    disableMaxValidation={true}
                    fetchAssetsParams={{
                        queryParams: { daoId, onlyParent: true },
                    }}
                    fieldPrefix={fieldPrefix}
                    hideAmount={true}
                />
            </InputContainer>

            <CapitalDistributorCampaignPayoutField
                daoId={daoId}
                fieldPrefix={fieldPrefix}
            />

            {dao && (
                <PluginSingleComponent
                    asset={selectedAsset}
                    dao={dao}
                    pluginId={dao.id}
                    slotId={
                        CapitalFlowDaoSlotId.CAPITAL_DISTRIBUTOR_MEMBERS_FILE_DOWNLOAD
                    }
                />
            )}

            <InputContainer
                alert={merkleTreeInfo == null ? merkleTreeInfoAlert : undefined}
                helpText={t(
                    'app.actions.capitalDistributor.capitalDistributorCreateCampaignActionCreateForm.jsonUpload.helpText',
                )}
                id="capitalDistributorCampaignJsonUpload"
                label={t(
                    'app.actions.capitalDistributor.capitalDistributorCreateCampaignActionCreateForm.jsonUpload.label',
                )}
                // The field's element, holding its inline error: a failed submit scrolls here and focuses the upload.
                ref={merkleTreeInfoRef}
                useCustomWrapper={true}
            >
                <div className="flex flex-col gap-related">
                    {merkleTreeInfo != null && (
                        <Card className="px-inset-surface-wide py-inset-surface-flat--fixed-8 shadow-surface-sm">
                            <DefinitionList.Container>
                                <DefinitionList.Item
                                    term={t(
                                        'app.actions.capitalDistributor.capitalDistributorCreateCampaignActionCreateForm.jsonUpload.alert.fileNameTerm',
                                    )}
                                >
                                    {merkleTreeInfo.fileName}
                                </DefinitionList.Item>
                                <DefinitionList.Item
                                    term={t(
                                        'app.actions.capitalDistributor.capitalDistributorCreateCampaignActionCreateForm.jsonUpload.alert.totalMembersTerm',
                                    )}
                                >
                                    {t(
                                        'app.actions.capitalDistributor.capitalDistributorCreateCampaignActionCreateForm.jsonUpload.totalMembers',
                                        {
                                            totalMembers:
                                                merkleTreeInfo.totalMembers,
                                        },
                                    )}
                                </DefinitionList.Item>
                                <DefinitionList.Item
                                    term={t(
                                        'app.actions.capitalDistributor.capitalDistributorCreateCampaignActionCreateForm.jsonUpload.alert.merkleRootTerm',
                                    )}
                                >
                                    <HashOutput
                                        value={merkleTreeInfo.merkleRoot}
                                    />
                                </DefinitionList.Item>
                            </DefinitionList.Container>
                        </Card>
                    )}

                    <Button
                        className="w-fit"
                        iconLeft={IconType.WITHDRAW}
                        onClick={() => fileUploadInputRef.current?.click()}
                        size="md"
                        variant={
                            merkleTreeInfo == null && merkleTreeInfoAlert
                                ? 'critical'
                                : 'tertiary'
                        }
                    >
                        {t(
                            `app.actions.capitalDistributor.capitalDistributorCreateCampaignActionCreateForm.jsonUpload.${merkleTreeInfo ? 'buttonAlt' : 'button'}`,
                        )}
                    </Button>
                </div>
                <input
                    accept=".json"
                    className="hidden"
                    onChange={handleJsonUpload}
                    ref={fileUploadInputRef}
                    type="file"
                />
            </InputContainer>

            <CapitalDistributorCampaignScheduleField
                fieldPrefix={fieldPrefix}
            />
        </div>
    );
};
