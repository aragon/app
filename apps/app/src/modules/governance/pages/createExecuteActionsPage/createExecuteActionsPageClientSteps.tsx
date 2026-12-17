import { useMemo } from 'react';
import { useWatch } from 'react-hook-form';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { daoUtils } from '@/shared/utils/daoUtils';
import { useTranslations } from '../../../../shared/components/translationsProvider';
import { WizardPage } from '../../../../shared/components/wizards/wizardPage';
import { ActionsFooterTools } from '../../components/actionsFooterTools';
import {
    CreateExecuteActionsForm,
    type IExecuteActionsFormData,
} from '../../components/createExecuteActionsForm';
import type { SimulateActionsTarget } from '../../dialogs/simulateActionsDialog';
import { useProposalActionsEditor } from '../../hooks/useProposalActionsEditor';
import { useSimulateActions } from '../../hooks/useSimulateActions';
import {
    CreateExecuteActionsWizardStep,
    createExecuteActionsWizardId,
    createExecuteActionsWizardSteps,
} from './createExecuteActionsPageDefinitions';

export interface ICreateExecuteActionsPageClientStepsProps {
    /**
     * ID of the DAO to execute actions on.
     */
    daoId: string;
}

export const CreateExecuteActionsPageClientSteps: React.FC<
    ICreateExecuteActionsPageClientStepsProps
> = (props) => {
    const { daoId } = props;
    const { t } = useTranslations();
    const { address } = useWalletAccount();

    const actions = useWatch<
        Record<string, IExecuteActionsFormData['actions']>
    >({ name: 'actions' });
    const [actionsStep] = createExecuteActionsWizardSteps;

    const { network, address: daoAddress } = daoUtils.parseDaoId(daoId);
    // Direct execution runs from the connected wallet, so there is nothing to simulate without one.
    const simulationTarget = useMemo<SimulateActionsTarget | undefined>(
        () =>
            address == null
                ? undefined
                : { type: 'dao', daoAddress, from: address },
        [address, daoAddress],
    );

    // One instance of the actions, for the editor and for the tools of the footer (More, Simulate).
    const editor = useProposalActionsEditor({ daoId });
    const simulate = useSimulateActions({
        network,
        target: simulationTarget,
        formId: createExecuteActionsWizardId,
        prepare: editor.prepare,
    });

    return (
        <WizardPage.Step
            compactFooter={true}
            description={t(
                `app.governance.createExecuteActionsPage.steps.${CreateExecuteActionsWizardStep.ACTIONS}.description`,
            )}
            disableNext={actions?.length ? undefined : true}
            footerTools={
                <ActionsFooterTools
                    editor={editor}
                    simulate={simulate}
                    simulateLabel={t(
                        'app.governance.simulateActionsDialog.simulate',
                    )}
                />
            }
            title={t(
                `app.governance.createExecuteActionsPage.steps.${CreateExecuteActionsWizardStep.ACTIONS}.title`,
            )}
            {...actionsStep}
        >
            <CreateExecuteActionsForm.Actions daoId={daoId} editor={editor} />
        </WizardPage.Step>
    );
};
