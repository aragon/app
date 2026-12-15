'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import { useWizardReturnTo } from '@/modules/application/hooks/useWizardReturnTo';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import { useDao } from '@/shared/api/daoService';
import { TransactionType } from '@/shared/api/transactionService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { WizardPage } from '@/shared/components/wizards/wizardPage';
import { useDaoPlugins } from '@/shared/hooks/useDaoPlugins';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { daoUtils } from '@/shared/utils/daoUtils';
import { errorUtils } from '@/shared/utils/errorUtils';
import { pendingTransactionManager } from '@/shared/utils/pendingTransactionManager';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import {
    CreateProposalForm,
    type ICreateProposalFormData,
} from '../../components/createProposalForm';
import { GovernanceDialogId } from '../../constants/governanceDialogId';
import { proposalWizardStartParam } from '../../constants/proposalWizardStart';
import type {
    IPublishProposalDialogParams,
    PrepareProposalActionFunction,
    PrepareProposalActionMap,
} from '../../dialogs/publishProposalDialog';
// Imported directly (not via the dialog barrel) so the guard doesn't pull the dialog into this bundle.
import { publishProposalDialogUtils } from '../../dialogs/publishProposalDialog/publishProposalDialogUtils';
import { useProposalActionsPreset } from '../../hooks/useProposalActionsPreset';
import { useProposalPermissionCheckGuard } from '../../hooks/useProposalPermissionCheckGuard';
import { proposalResumeRegistry } from '../../utils/proposalResumeRegistry';
import { proposalUrlUtils } from '../../utils/proposalUrlUtils';
import { CreateProposalPageClientSteps } from './createProposalPageClientSteps';
import {
    createProposalWizardActionsFirstOrder,
    createProposalWizardId,
    createProposalWizardSteps,
} from './createProposalPageDefinitions';

export interface ICreateProposalPageClientProps {
    /**
     * ID of the DAO to create a proposal for.
     */
    daoId: string;
    /**
     * Address of the plugin to create the proposal for.
     */
    pluginAddress: string;
    /**
     * Exit of the wizard when the reader cannot create the proposal. Defaults to the proposals of the DAO.
     */
    exitPath?: string;
}

export const CreateProposalPageClient: React.FC<
    ICreateProposalPageClientProps
> = (props) => {
    const { daoId, pluginAddress, exitPath } = props;

    const { t } = useTranslations();
    const { open } = useDialogContext();
    const route = useDaoRoute();
    const returnTo = useWizardReturnTo();

    // Undefined only when the plugin address is unknown (e.g. a stale link to an uninstalled
    // process), which is why the not-found state below needs no loading guard: the route's
    // wizard layout fetches the DAO and dehydrates it into this tree, so `useDao` already holds
    // it on the first render — server and client alike. Should that layout ever stop
    // prefetching, this branch would flash a not-found on every legitimate load.
    const plugin = useDaoPlugins({
        daoId,
        pluginAddress,
        includeLinkedAccounts: true,
    })?.[0]?.meta;

    const { data: dao } = useDao({ urlParams: { id: daoId } });

    // The DAO the proposal acts on: the linked account for a plugin of one, as the action composer has it.
    const proposalDaoId =
        plugin == null
            ? daoId
            : daoUtils.resolvePluginDaoId(daoId, plugin, dao);

    const urlPresetActions = useProposalActionsPreset({
        daoId: proposalDaoId,
    });
    // A process with restricted execution gets no preset: the composer offers it only the authorized actions.
    const presetActions =
        plugin?.conditionAddress == null ? urlPresetActions : [];

    // Null outside the App Router, e.g. in tests that do not mock the route.
    const isActionsFirst =
        useSearchParams()?.get(proposalWizardStartParam) === 'actions';

    useProposalPermissionCheckGuard({
        daoId,
        pluginAddress,
        redirectTab: 'proposals',
        exitPath,
    });

    // Exit of the wizard as its close link has it; undefined on a DAO route, where the exits fall back to the DAO.
    const wizardExitUrl = returnTo ?? exitPath;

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
        () => ({ prepareActions, addPrepareAction, processPlugin: plugin }),
        [prepareActions, addPrepareAction, plugin],
    );

    const processedSteps = useMemo(
        () =>
            createProposalWizardSteps.map((step) => ({
                ...step,
                order: isActionsFirst
                    ? createProposalWizardActionsFirstOrder.indexOf(step.id)
                    : step.order,
                meta: { ...step.meta, name: t(step.meta.name) },
            })),
        [t, isActionsFirst],
    );

    // Started on the actions, the proposal always carries them: the metadata step has no switch to leave them out.
    const defaultValues: Partial<ICreateProposalFormData> = isActionsFirst
        ? { actions: presetActions, addActions: true }
        : { actions: presetActions };

    if (plugin == null) {
        const pluginNotFoundError = new AragonBackendServiceError(
            AragonBackendServiceError.pluginNotFoundCode,
            `CreateProposalPageClient: no plugin found for address ${pluginAddress}`,
            404,
        );

        return (
            <Page.Error
                actionLink={
                    wizardExitUrl ??
                    proposalUrlUtils.getProposalsUrl(route, dao)
                }
                error={errorUtils.serialize(pluginNotFoundError)}
                errorNamespace="app.governance.createProposalPage.error"
            />
        );
    }

    const analyticsPrivateProps = plausibleAnalyticsUtils.getPrivateProps(
        daoUtils.parseDaoId(proposalDaoId),
    );

    const handleFormSubmit = (values: ICreateProposalFormData) => {
        // We are always saving actions on the form so that user doesn't lose them if they navigate around the form.
        const { actions, addActions } = values;
        const proposal = { ...values, actions: addActions ? actions : [] };
        const params: IPublishProposalDialogParams = {
            proposal,
            daoId,
            plugin,
            prepareActions,
            indexingFallbackUrl: wizardExitUrl,
        };

        // Editing the form after closing the dialog produces a new intentId, so the prior in-flight
        // proposal creation is no longer resumed and a fresh submit would create a second proposal.
        // Warn when another proposal creation for this DAO + plugin is still pending/submitted; an
        // unchanged form shares the intentId and resumes as before (no conflict, no warning).
        const intentId = publishProposalDialogUtils.buildProposalIntentId({
            daoId,
            plugin,
            proposal,
        });
        const scope = publishProposalDialogUtils.buildProposalScope(
            daoId,
            plugin.address,
        );
        const conflictFilter = {
            type: TransactionType.PROPOSAL_CREATE,
            scope,
            excludeIntentId: intentId,
        };

        const trackWizardSubmit = () => {
            const actionCount = proposal.actions.length;
            plausibleAnalyticsUtils.track(
                'wizard_submit',
                {
                    flow: 'create_proposal',
                    actionCount,
                    hasActions: actionCount > 0,
                    pluginInterfaceType: plugin.interfaceType,
                },
                analyticsPrivateProps,
            );
        };

        const openPublishDialog = () => {
            // "New transaction" / no conflict: the user has committed to this proposal, so supersede any
            // other in-flight creation for this DAO + plugin that would otherwise keep warning forever.
            pendingTransactionManager.clearActive(conflictFilter);
            proposalResumeRegistry.set(intentId, { params, route });
            trackWizardSubmit();
            open(GovernanceDialogId.PUBLISH_PROPOSAL, { params, route });
        };

        const conflicts = pendingTransactionManager.getActive(conflictFilter);

        if (conflicts.length > 0) {
            // Offer to resume the conflicting in-flight creation when we still hold the params needed
            // to reopen its dialog (session-scoped; lost after a reload).
            const resumeEntry = conflicts
                .map(([id]) => proposalResumeRegistry.get(id))
                .find((registered) => registered != null);
            // Reopened on the route it was first opened on, which its indexing fallback was built for.
            const onResume =
                resumeEntry != null
                    ? () =>
                          open(GovernanceDialogId.PUBLISH_PROPOSAL, {
                              params: resumeEntry.params,
                              route: resumeEntry.route,
                          })
                    : undefined;

            open(GovernanceDialogId.DUPLICATE_PROPOSAL_WARNING, {
                params: { onProceed: openPublishDialog, onResume },
            });
            return;
        }

        openPublishDialog();
    };

    return (
        <Page.Main fullWidth={true}>
            <WizardPage.Container
                analytics={{
                    flow: 'create_proposal',
                    props: { pluginInterfaceType: plugin.interfaceType },
                    privateProps: analyticsPrivateProps,
                }}
                defaultValues={defaultValues}
                finalStep={t('app.governance.createProposalPage.finalStep')}
                id={createProposalWizardId}
                initialSteps={processedSteps}
                onSubmit={handleFormSubmit}
                submitLabel={t('app.governance.createProposalPage.submitLabel')}
            >
                <CreateProposalForm.Provider value={contextValues}>
                    <CreateProposalPageClientSteps
                        daoId={daoId}
                        isActionsFirst={isActionsFirst}
                        pluginAddress={pluginAddress}
                        steps={processedSteps}
                    />
                </CreateProposalForm.Provider>
            </WizardPage.Container>
        </Page.Main>
    );
};
