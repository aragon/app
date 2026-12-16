'use client';

import { useRouter } from 'next/navigation';
import { useWizardReturnToQuery } from '@/modules/application/hooks/useWizardReturnTo';
import { type IDaoPlugin, useDao } from '@/shared/api/daoService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import type { IFilterComponentPlugin } from '@/shared/components/pluginFilterComponent';
import { useTranslations } from '@/shared/components/translationsProvider';
import { pluginGroupFilter } from '@/shared/hooks/useDaoPlugins';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { GovernanceDialogId } from '../../constants/governanceDialogId';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import type { ISelectPluginDialogParams } from '../../dialogs/selectPluginDialog';
import { proposalUrlUtils } from '../../utils/proposalUrlUtils';
import { usePermissionCheckGuard } from '../usePermissionCheckGuard';

export interface IUseCreateProposalActionParams {
    /**
     * ID of the DAO to create the proposal on.
     */
    daoId: string;
    /**
     * Process selected on the proposal list, which the proposal is created on when it is the only one.
     */
    activePlugin?: IFilterComponentPlugin<IDaoPlugin>;
    /**
     * Processes listed on the proposal list, the group filter included. More than one opens the process selection
     * first.
     */
    plugins?: IFilterComponentPlugin<IDaoPlugin>[];
}

export type IUseCreateProposalActionResult = { label: string } & (
    | { href: string; onClick?: undefined }
    | { onClick: () => void; href?: undefined }
);

/**
 * Button props of the "create proposal" action: the process selection when the DAO has several processes, otherwise
 * the create-proposal page of the selected process, behind the permission check of that process.
 */
export const useCreateProposalAction = (
    params: IUseCreateProposalActionParams,
): IUseCreateProposalActionResult => {
    const { daoId, activePlugin, plugins } = params;

    const { t } = useTranslations();
    const { open } = useDialogContext();
    const router = useRouter();
    const route = useDaoRoute();
    const returnToQuery = useWizardReturnToQuery();

    const { data: dao } = useDao({ urlParams: { id: daoId } });

    const label = t('app.governance.useCreateProposalAction.label');

    const handlePermissionGuardSuccess = (plugin?: IDaoPlugin) => {
        const targetPlugin = plugin ?? activePlugin?.meta;

        if (targetPlugin != null && dao != null) {
            router.push(
                proposalUrlUtils.getCreateProposalUrl(
                    route,
                    dao,
                    targetPlugin.address,
                    returnToQuery,
                ),
            );
        }
    };

    const { check: createProposalGuard, result: canCreateProposal } =
        usePermissionCheckGuard({
            permissionNamespace: 'proposal',
            slotId: GovernanceSlotId.GOVERNANCE_PERMISSION_CHECK_PROPOSAL_CREATION,
            onSuccess: handlePermissionGuardSuccess,
            plugin: activePlugin?.meta,
            daoId,
        });

    const handlePluginSelected = (plugin: IDaoPlugin) =>
        createProposalGuard({
            plugin,
            onSuccess: () => handlePermissionGuardSuccess(plugin),
        });

    const openSelectPluginDialog = () => {
        const initialPlugin =
            activePlugin?.id === pluginGroupFilter.id
                ? undefined
                : activePlugin;
        const dialogParams: ISelectPluginDialogParams = {
            daoId,
            initialPlugin,
            onPluginSelected: handlePluginSelected,
        };
        open(GovernanceDialogId.SELECT_PLUGIN, { params: dialogParams });
    };

    if (plugins != null && plugins.length > 1) {
        return { label, onClick: openSelectPluginDialog };
    }

    if (canCreateProposal && activePlugin != null && dao != null) {
        return {
            label,
            href: proposalUrlUtils.getCreateProposalUrl(
                route,
                dao,
                activePlugin.meta.address,
                returnToQuery,
            ),
        };
    }

    return { label, onClick: () => createProposalGuard() };
};
