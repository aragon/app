'use client';

import { useCallback, useMemo, useState } from 'react';
import { useWizardReturnTo } from '@/modules/application/hooks/useWizardReturnTo';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { WizardPage } from '@/shared/components/wizards/wizardPage';
import { daoUtils } from '@/shared/utils/daoUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import type { IExecuteActionsFormData } from '../../components/createExecuteActionsForm';
import { CreateExecuteActionsForm } from '../../components/createExecuteActionsForm';
import { GovernanceDialogId } from '../../constants/governanceDialogId';
import type { IExecuteActionsDialogParams } from '../../dialogs/executeActionsDialog';
import type {
    PrepareProposalActionFunction,
    PrepareProposalActionMap,
} from '../../dialogs/publishProposalDialog';
import { useExecutePermissionCheckGuard } from '../../hooks/useExecutePermissionCheckGuard';
import { useProposalActionsPreset } from '../../hooks/useProposalActionsPreset';
import { CreateExecuteActionsPageClientSteps } from './createExecuteActionsPageClientSteps';
import {
    createExecuteActionsWizardId,
    createExecuteActionsWizardSteps,
} from './createExecuteActionsPageDefinitions';

export interface ICreateExecuteActionsPageClientProps {
    /**
     * ID of the DAO to execute actions on.
     */
    daoId: string;
    /**
     * Redirect target when the wallet lacks the execute permission. Defaults to the transactions of the DAO.
     */
    exitPath?: string;
}

export const CreateExecuteActionsPageClient: React.FC<
    ICreateExecuteActionsPageClientProps
> = (props) => {
    const { daoId, exitPath } = props;

    const { t } = useTranslations();
    const { open } = useDialogContext();
    const returnTo = useWizardReturnTo();
    const presetActions = useProposalActionsPreset({ daoId });

    useExecutePermissionCheckGuard({ daoId, exitPath });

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

    const analyticsPrivateProps = plausibleAnalyticsUtils.getPrivateProps(
        daoUtils.parseDaoId(daoId),
    );

    const handleFormSubmit = (values: IExecuteActionsFormData) => {
        const params: IExecuteActionsDialogParams = {
            daoId,
            actions: values.actions,
            prepareActions,
            // Exit of the wizard as its close link has it; undefined on a DAO route, where the dialog falls back to
            // the transactions of the DAO.
            successUrl: returnTo ?? exitPath,
        };
        plausibleAnalyticsUtils.track(
            'wizard_submit',
            {
                flow: 'direct_execute_actions',
                actionCount: values.actions.length,
            },
            analyticsPrivateProps,
        );
        open(GovernanceDialogId.EXECUTE_ACTIONS, { params });
    };

    const processedSteps = useMemo(
        () =>
            createExecuteActionsWizardSteps.map((step) => ({
                ...step,
                meta: { ...step.meta, name: t(step.meta.name) },
            })),
        [t],
    );

    return (
        <Page.Main fullWidth={true}>
            <WizardPage.Container
                analytics={{
                    flow: 'direct_execute_actions',
                    privateProps: analyticsPrivateProps,
                }}
                defaultValues={{ actions: presetActions }}
                id={createExecuteActionsWizardId}
                initialSteps={processedSteps}
                onSubmit={handleFormSubmit}
                submitLabel={t(
                    'app.governance.createExecuteActionsPage.submitLabel',
                )}
            >
                <CreateExecuteActionsForm.Provider value={contextValues}>
                    <CreateExecuteActionsPageClientSteps daoId={daoId} />
                </CreateExecuteActionsForm.Provider>
            </WizardPage.Container>
        </Page.Main>
    );
};
