'use client';

import { useMemo } from 'react';
import { useWatch } from 'react-hook-form';
import { useTranslations } from '@/shared/components/translationsProvider';
import type { IWizardStepperStep } from '@/shared/components/wizards/wizard';
import { WizardPage } from '@/shared/components/wizards/wizardPage';
import { useDaoPlugins } from '@/shared/hooks/useDaoPlugins';
import { daoUtils } from '@/shared/utils/daoUtils';
import { pluginRegistryUtils } from '@/shared/utils/pluginRegistryUtils';
import { ActionsFooterTools } from '../../components/actionsFooterTools';
import {
    CreateProposalForm,
    type ICreateProposalFormData,
} from '../../components/createProposalForm';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import type { SimulateActionsTarget } from '../../dialogs/simulateActionsDialog';
import { useProposalActionsEditor } from '../../hooks/useProposalActionsEditor';
import { useSimulateActions } from '../../hooks/useSimulateActions';
import {
    CreateProposalWizardStep,
    createProposalWizardId,
} from './createProposalPageDefinitions';

export interface ICreateProposalPageClientStepsProps {
    /**
     * Steps of the wizard.
     */
    steps: IWizardStepperStep[];
    /**
     * ID of the DAO.
     */
    daoId: string;
    /**
     * Address of the plugin to create the proposal for.
     */
    pluginAddress: string;
    /**
     * Whether the wizard starts on the actions (`proposalWizardStartParam`). The proposal then always carries actions,
     * at least one.
     */
    isActionsFirst?: boolean;
}

const getStep = (steps: IWizardStepperStep[], id: CreateProposalWizardStep) =>
    steps.find((step) => step.id === id)!;

export const CreateProposalPageClientSteps: React.FC<
    ICreateProposalPageClientStepsProps
> = (props) => {
    const { steps, daoId, pluginAddress, isActionsFirst = false } = props;

    const { t } = useTranslations();

    const addActions = useWatch<ICreateProposalFormData>({
        name: 'addActions',
        defaultValue: true,
    });
    const actions = useWatch<ICreateProposalFormData, 'actions'>({
        name: 'actions',
    });

    const metadataStep = getStep(steps, CreateProposalWizardStep.METADATA);
    const actionsStep = getStep(steps, CreateProposalWizardStep.ACTIONS);
    const settingsStep = getStep(steps, CreateProposalWizardStep.SETTINGS);

    const { id: pluginId } = useDaoPlugins({
        daoId,
        pluginAddress,
        includeLinkedAccounts: true,
    })![0];
    const slotId = GovernanceSlotId.GOVERNANCE_CREATE_PROPOSAL_SETTINGS_FORM;
    const hideSettingsStep =
        pluginRegistryUtils.getSlotComponent({ slotId, pluginId }) == null;

    const { network } = daoUtils.parseDaoId(daoId);
    const simulationTarget = useMemo<SimulateActionsTarget>(
        () => ({ type: 'plugin', pluginAddress }),
        [pluginAddress],
    );

    // One instance of the actions, for the editor and for the tools of the footer (More, Simulate).
    const editor = useProposalActionsEditor({ daoId });
    const simulate = useSimulateActions({
        network,
        target: simulationTarget,
        formId: createProposalWizardId,
        prepare: editor.prepare,
    });

    return (
        <>
            <WizardPage.Step
                description={t(
                    `app.governance.createProposalPage.steps.${CreateProposalWizardStep.METADATA}.description`,
                )}
                title={t(
                    `app.governance.createProposalPage.steps.${CreateProposalWizardStep.METADATA}.title`,
                )}
                {...metadataStep}
            >
                <CreateProposalForm.Metadata hideAddActions={isActionsFirst} />
            </WizardPage.Step>
            <WizardPage.Step
                compactFooter={true}
                description={t(
                    `app.governance.createProposalPage.steps.${CreateProposalWizardStep.ACTIONS}.description`,
                )}
                disableNext={isActionsFirst && !actions?.length}
                footerTools={
                    <ActionsFooterTools
                        editor={editor}
                        simulate={simulate}
                        simulateLabel={t(
                            'app.governance.simulateActionsDialog.simulate',
                        )}
                    />
                }
                hidden={addActions === false}
                title={t(
                    `app.governance.createProposalPage.steps.${CreateProposalWizardStep.ACTIONS}.title`,
                )}
                {...actionsStep}
            >
                <CreateProposalForm.Actions
                    daoId={daoId}
                    editor={editor}
                    pluginAddress={pluginAddress}
                />
            </WizardPage.Step>
            <WizardPage.Step
                description={t(
                    `app.governance.createProposalPage.steps.${CreateProposalWizardStep.SETTINGS}.description`,
                )}
                hidden={hideSettingsStep}
                title={t(
                    `app.governance.createProposalPage.steps.${CreateProposalWizardStep.SETTINGS}.title`,
                )}
                {...settingsStep}
            >
                <CreateProposalForm.Settings
                    daoId={daoId}
                    pluginAddress={pluginAddress}
                />
            </WizardPage.Step>
        </>
    );
};
