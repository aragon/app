'use client';

import { useRouter } from 'next/navigation';
import { useWizardReturnToQuery } from '@/modules/application/hooks/useWizardReturnTo';
import {
    type IWorkspaceUrlParams,
    workspaceUrlUtils,
} from '@/modules/workspace/utils/workspaceUrlUtils';
import { type IDaoPlugin, useDao } from '@/shared/api/daoService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import type { IFilterComponentPlugin } from '@/shared/components/pluginFilterComponent';
import { useTranslations } from '@/shared/components/translationsProvider';
import { pluginGroupFilter } from '@/shared/hooks/useDaoPlugins';
import { daoUtils } from '@/shared/utils/daoUtils';
import { GovernanceDialogId } from '../../constants/governanceDialogId';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import type { ISelectPluginDialogParams } from '../../dialogs/selectPluginDialog';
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
    /**
     * Workspace selection of the page, set when the page runs inside a workspace. The create-proposal page then opens
     * on the account page of the DAO, keeping the selection, and its exits return to the current page.
     */
    workspaceParams?: IWorkspaceUrlParams;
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
    const { daoId, activePlugin, plugins, workspaceParams } = params;

    const { t } = useTranslations();
    const { open } = useDialogContext();
    const router = useRouter();
    const returnToQuery = useWizardReturnToQuery();

    const { data: dao } = useDao({ urlParams: { id: daoId } });

    const label = t('app.governance.useCreateProposalAction.label');

    const buildProposalUrl = (plugin: IDaoPlugin) => {
        const path = `create/${plugin.address}/proposal`;

        return workspaceParams != null && dao != null
            ? workspaceUrlUtils.getAccountUrl(
                  dao,
                  path,
                  workspaceParams,
                  returnToQuery,
              )
            : daoUtils.getDaoUrl(dao, path)!;
    };

    const handlePermissionGuardSuccess = (plugin?: IDaoPlugin) => {
        const targetPlugin = plugin ?? activePlugin?.meta;

        if (targetPlugin != null) {
            router.push(buildProposalUrl(targetPlugin));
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

    if (canCreateProposal && activePlugin != null) {
        return { label, href: buildProposalUrl(activePlugin.meta) };
    }

    return { label, onClick: () => createProposalGuard() };
};
