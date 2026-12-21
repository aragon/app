import {
    Button,
    IconType,
    InputContainer,
    RadioCard,
    RadioGroup,
} from '@aragon/gov-ui-kit';
import { useMemo } from 'react';
import { useFieldArray, useWatch } from 'react-hook-form';
import { CreateDaoSlotId } from '@/modules/createDao/constants/moduleSlots';
import { useFeatureFlags } from '@/shared/components/featureFlagsProvider';
import { PluginSingleComponent } from '@/shared/components/pluginSingleComponent';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useFormField } from '@/shared/hooks/useFormField';
import { BodyType } from '../../../types/enum';
import {
    GovernanceType,
    type ICreateProcessFormData,
    type ICreateProcessFormDataAdvanced,
    ProposalCreationMode,
} from '../createProcessFormDefinitions';
import { ExistingConditionCard } from './existingConditionCard';
import { ProposalCreationSettingsDefault } from './proposalCreationSettingsDefault';

export interface ICreateProcessFormProposalCreationProps {}

export const CreateProcessFormProposalCreation: React.FC<
    ICreateProcessFormProposalCreationProps
> = () => {
    const { t } = useTranslations();
    const { isEnabled } = useFeatureFlags();

    const isExistingConditionEnabled = isEnabled(
        'existingProposalCreationCondition',
    );

    const governanceType = useWatch<ICreateProcessFormData, 'governanceType'>({
        name: 'governanceType',
    });
    const isAdvancedGovernance = governanceType === GovernanceType.ADVANCED;

    const basicProcessBody = useWatch<ICreateProcessFormData, 'body'>({
        name: 'body',
    });
    const stages = useWatch<ICreateProcessFormData, 'stages'>({
        name: 'stages',
    });

    const {
        fields: existingConditionFields,
        append: appendExistingCondition,
        remove: removeExistingCondition,
    } = useFieldArray<
        ICreateProcessFormDataAdvanced,
        'existingProposalCreationConditions'
    >({ name: 'existingProposalCreationConditions' });

    const showExistingConditions =
        isExistingConditionEnabled && isAdvancedGovernance;
    const showBasicNotSupported =
        isExistingConditionEnabled && !isAdvancedGovernance;

    const hasExistingConditions =
        showExistingConditions && existingConditionFields.length > 0;

    const getBodyFormPrefix = (bodyIndex: number, stageIndex?: number) =>
        stageIndex != null
            ? `stages.${stageIndex.toString()}.bodies.${bodyIndex.toString()}`
            : 'body';

    const processBodies = useMemo(() => {
        // Keep the original bodyIndex since EXTERNAL bodies are filtered out
        const processedBodies = isAdvancedGovernance
            ? stages.flatMap((stage, stageIndex) =>
                  stage.bodies.map((body, bodyIndex) => ({
                      ...body,
                      stageIndex,
                      bodyIndex,
                  })),
              )
            : [{ ...basicProcessBody, stageIndex: undefined, bodyIndex: 0 }];

        return processedBodies.filter(
            (body) => body.type !== BodyType.EXTERNAL || body.isSafe,
        );
    }, [isAdvancedGovernance, stages, basicProcessBody]);

    const canBodiesCreateProposals = processBodies.some(
        (body) => body.canCreateProposal,
    );

    // Proposal creation must be granted through at least one body or existing condition contract
    const hasProposalCreationSources =
        canBodiesCreateProposals || hasExistingConditions;
    const createProposalsError =
        'app.createDao.createProcessForm.proposalCreation.bodies.error';

    const { ANY_WALLET, LISTED_BODIES } = ProposalCreationMode;

    // No body or condition can create proposals in the mode picked: it stops Next (the rule) and shows a notice.
    const hasProposalCreationProblem = (selectedMode: ProposalCreationMode) =>
        selectedMode !== ANY_WALLET && !hasProposalCreationSources;

    const {
        onChange: onModeChange,
        value: mode,
        // The settings' notice below shows the rule's message, once.
        alert: _modeAlert,
        ...modeField
    } = useFormField<ICreateProcessFormData, 'proposalCreationMode'>(
        'proposalCreationMode',
        {
            label: t(
                'app.createDao.createProcessForm.proposalCreation.mode.label',
            ),
            rules: {
                validate: (value) =>
                    hasProposalCreationProblem(value)
                        ? createProposalsError
                        : undefined,
            },
            defaultValue: LISTED_BODIES,
        },
    );

    // No body or condition can create proposals: a problem of the settings, not of a field the user edits. It shows while
    // it lasts, from the settings themselves, in place of the field's error; the rule above only stops Next.
    const permissionsAlert = hasProposalCreationProblem(mode)
        ? { message: t(createProposalsError), variant: 'critical' as const }
        : undefined;

    return (
        <>
            <RadioGroup
                className="flex gap-group md:!flex-row"
                onValueChange={onModeChange}
                value={mode}
                {...modeField}
            >
                <RadioCard
                    className="min-w-0"
                    description={t(
                        'app.createDao.createProcessForm.proposalCreation.mode.bodiesDescription',
                    )}
                    label={t(
                        'app.createDao.createProcessForm.proposalCreation.mode.bodiesLabel',
                    )}
                    value={LISTED_BODIES}
                />
                <RadioCard
                    className="min-w-0"
                    description={t(
                        'app.createDao.createProcessForm.proposalCreation.mode.anyDescription',
                    )}
                    label={t(
                        'app.createDao.createProcessForm.proposalCreation.mode.anyLabel',
                    )}
                    value={ANY_WALLET}
                />
            </RadioGroup>
            <InputContainer
                alert={permissionsAlert}
                className={mode === ANY_WALLET ? 'hidden' : ''}
                id="proposalCreationBodies"
                label={t(
                    'app.createDao.createProcessForm.proposalCreation.bodies.label',
                )}
                useCustomWrapper={true}
            >
                {processBodies.map((body) => (
                    <PluginSingleComponent
                        body={body}
                        Fallback={ProposalCreationSettingsDefault}
                        formPrefix={getBodyFormPrefix(
                            body.bodyIndex,
                            body.stageIndex,
                        )}
                        key={body.internalId}
                        mode={mode}
                        pluginId={body.plugin}
                        slotId={
                            CreateDaoSlotId.CREATE_DAO_PROPOSAL_CREATION_SETTINGS
                        }
                    />
                ))}
                {showExistingConditions && (
                    <>
                        {existingConditionFields.map((field, index) => (
                            <ExistingConditionCard
                                formPrefix={`existingProposalCreationConditions.${index.toString()}`}
                                key={field.id}
                                onRemove={() => removeExistingCondition(index)}
                            />
                        ))}
                        <Button
                            className="self-start"
                            iconLeft={IconType.PLUS}
                            onClick={() =>
                                appendExistingCondition({ address: '' })
                            }
                            size="md"
                            variant="tertiary"
                        >
                            {t(
                                'app.createDao.createProcessForm.proposalCreation.existingCondition.add',
                            )}
                        </Button>
                    </>
                )}
                {showBasicNotSupported && (
                    <p className="type-supporting--compact-detail text-surface-secondary">
                        {t(
                            'app.createDao.createProcessForm.proposalCreation.existingCondition.basicNotSupported',
                        )}
                    </p>
                )}
            </InputContainer>
        </>
    );
};
