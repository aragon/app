'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { useWatch } from 'react-hook-form';
import { safeActionComposerUtils } from '@/actions/safe';
import { ActionsFooterTools } from '@/modules/governance/components/actionsFooterTools';
import {
    CreateExecuteActionsForm,
    type IExecuteActionsFormData,
} from '@/modules/governance/components/createExecuteActionsForm';
import { ProposalActionsEditor } from '@/modules/governance/components/proposalActionsEditor';
import type {
    PrepareProposalActionFunction,
    PrepareProposalActionMap,
} from '@/modules/governance/dialogs/publishProposalDialog';
import type {
    ISimulatedActions,
    SimulateActionsTarget,
} from '@/modules/governance/dialogs/simulateActionsDialog';
import { useProposalActionsEditor } from '@/modules/governance/hooks/useProposalActionsEditor';
import { useProposalActionsPreset } from '@/modules/governance/hooks/useProposalActionsPreset';
import { useSimulateActions } from '@/modules/governance/hooks/useSimulateActions';
import type { Network } from '@/shared/api/daoService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { WizardPage } from '@/shared/components/wizards/wizardPage';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { SafeDialogId } from '../../constants/safeDialogId';
import type { ISafeCreateTransactionDialogParams } from '../../dialogs/safeCreateTransactionDialog';
import { useSafeOwnerGuard } from '../../hooks/useSafeOwnerGuard';
import {
    SafeCreateTransactionWizardStep,
    safeCreateTransactionWizardId,
    safeCreateTransactionWizardSteps,
} from './safeCreateTransactionWizardDefinitions';

export interface ISafeCreateTransactionWizardProps {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe to create the transaction on.
     */
    safeAddress: string;
    /**
     * Called once the transaction is created and its dialog is left.
     */
    onCreated?: () => void;
}

const translationKey = 'app.safe.safeCreateTransactionWizard';

const analyticsFlow = 'safe_create_transaction';

interface ISafeCreateTransactionWizardActionsStepProps {
    /**
     * Network the actions are composed for.
     */
    network: Network;
    /**
     * Address of the Safe, the account the actions are executed from.
     */
    safeAddress: string;
    /**
     * Called with the result of each simulation run.
     */
    onSimulated: (simulation: ISimulatedActions) => void;
}

/**
 * Actions step of the wizard. A component of its own, as watching the actions needs the form the wizard provides.
 */
const SafeCreateTransactionWizardActionsStep: React.FC<
    ISafeCreateTransactionWizardActionsStepProps
> = (props) => {
    const { network, safeAddress, onSimulated } = props;

    const { t } = useTranslations();
    const actions = useWatch<
        Record<string, IExecuteActionsFormData['actions']>
    >({ name: 'actions' });
    const [actionsStep] = safeCreateTransactionWizardSteps;

    // The Safe's own actions, e.g. the ones changing its owners, only run on the Safe the transaction is created on.
    const accountActions = useMemo(
        () => safeActionComposerUtils.getActions({ safeAddress, t }),
        [safeAddress, t],
    );

    // The Safe runs the actions from one of its owners, so the simulation needs no connected wallet.
    const simulationTarget = useMemo<SimulateActionsTarget>(
        () => ({ type: 'safe', safeAddress }),
        [safeAddress],
    );
    // One instance of the actions, for the editor and for the tools of the footer (More, Simulate).
    const editor = useProposalActionsEditor();
    const simulate = useSimulateActions({
        network,
        target: simulationTarget,
        formId: safeCreateTransactionWizardId,
        prepare: editor.prepare,
        onSimulated,
    });

    return (
        <WizardPage.Step
            compactFooter={true}
            description={t(
                `${translationKey}.steps.${SafeCreateTransactionWizardStep.ACTIONS}.description`,
            )}
            disableNext={actions?.length ? undefined : true}
            footerTools={
                <ActionsFooterTools
                    editor={editor}
                    simulate={simulate}
                    simulateLabel={t(`${translationKey}.simulate`)}
                />
            }
            title={t(
                `${translationKey}.steps.${SafeCreateTransactionWizardStep.ACTIONS}.title`,
            )}
            {...actionsStep}
        >
            {/* Without a DAO the composer offers the actions any account can run: transfers from the Safe, contract calls,
            raw calldata and WalletConnect requests made as the Safe. It adds the Safe's own owner actions. */}
            <ProposalActionsEditor
                accountActions={accountActions}
                accountAddress={safeAddress}
                editor={editor}
                network={network}
                showMoreMenu={false}
            />
        </WizardPage.Step>
    );
};

/**
 * Full-page wizard creating a transaction directly on a Safe, with no DAO involved: the owner composes actions, then
 * reviews, signs and proposes the Safe transaction they make up. The actions step offers to simulate that transaction
 * before it is created.
 */
export const SafeCreateTransactionWizard: React.FC<
    ISafeCreateTransactionWizardProps
> = (props) => {
    const { network, safeAddress, onCreated } = props;

    const { t } = useTranslations();
    const { open } = useDialogContext();
    const { check: checkOwner } = useSafeOwnerGuard({ network, safeAddress });
    const presetActions = useProposalActionsPreset({
        accountAddress: safeAddress,
    });

    const [prepareActions, setPrepareActions] =
        useState<PrepareProposalActionMap>({});

    const addPrepareAction = useCallback(
        (type: string, prepareAction: PrepareProposalActionFunction) =>
            setPrepareActions((current) => ({
                ...current,
                [type]: prepareAction,
            })),
        [],
    );

    const contextValues = useMemo(
        () => ({ prepareActions, addPrepareAction }),
        [prepareActions, addPrepareAction],
    );

    // The latest simulation: the create dialog checks it ran the actions submitted.
    const simulationRef = useRef<ISimulatedActions>(undefined);
    const handleSimulated = useCallback((simulation: ISimulatedActions) => {
        simulationRef.current = simulation;
    }, []);

    const analyticsPrivateProps = plausibleAnalyticsUtils.getPrivateProps({
        network,
        address: safeAddress,
    });

    const handleFormSubmit = (values: IExecuteActionsFormData) => {
        const params: ISafeCreateTransactionDialogParams = {
            network,
            safeAddress,
            actions: values.actions,
            prepareActions,
            simulation: simulationRef.current,
            onCreated,
        };
        plausibleAnalyticsUtils.track(
            'wizard_submit',
            { flow: analyticsFlow, actionCount: values.actions.length },
            analyticsPrivateProps,
        );
        checkOwner({
            action: 'create',
            onSuccess: () => open(SafeDialogId.CREATE_TRANSACTION, { params }),
        });
    };

    const processedSteps = useMemo(
        () =>
            safeCreateTransactionWizardSteps.map((step) => ({
                ...step,
                meta: { ...step.meta, name: t(step.meta.name) },
            })),
        [t],
    );

    return (
        <Page.Main fullWidth={true}>
            <WizardPage.Container
                analytics={{
                    flow: analyticsFlow,
                    privateProps: analyticsPrivateProps,
                }}
                defaultValues={{ actions: presetActions }}
                id={safeCreateTransactionWizardId}
                initialSteps={processedSteps}
                onSubmit={handleFormSubmit}
                submitLabel={t(`${translationKey}.submitLabel`)}
            >
                <CreateExecuteActionsForm.Provider value={contextValues}>
                    <SafeCreateTransactionWizardActionsStep
                        network={network}
                        onSimulated={handleSimulated}
                        safeAddress={safeAddress}
                    />
                </CreateExecuteActionsForm.Provider>
            </WizardPage.Container>
        </Page.Main>
    );
};
