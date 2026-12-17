'use client';

import { useRouter } from 'next/navigation';
import { useWizardReturnToQuery } from '@/modules/application/hooks/useWizardReturnTo';
import { GovernanceDialogId } from '@/modules/governance/constants/governanceDialogId';
import { GovernanceSlotId } from '@/modules/governance/constants/moduleSlots';
import type { ISelectPluginDialogParams } from '@/modules/governance/dialogs/selectPluginDialog';
import { usePermissionCheckGuard } from '@/modules/governance/hooks/usePermissionCheckGuard';
import { proposalUrlUtils } from '@/modules/governance/utils/proposalUrlUtils';
import type { IDaoPlugin } from '@/shared/api/daoService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import type { IWorkspaceAccount } from '../../api/workspaceService';
import type { WorkspaceUrlQuery } from '../../utils/workspaceUrlUtils';

export interface IUseWorkspaceCreateProposalFlowOptions {
    /**
     * Whether the account selection comes first. The process selection is then stacked on top of it, so that its back
     * action pops only the process selection and reveals the account selection again.
     */
    hasAccountStep: boolean;
    /**
     * Query parameters the proposal wizard opens with, besides the return-to query.
     */
    query?: WorkspaceUrlQuery;
}

/**
 * Starts creating a proposal on a DAO account of a workspace: the process selection, the permission check of the
 * process picked, then the proposal wizard of the process, which exits back to the current page.
 * @returns A function starting the flow for an account.
 */
export const useWorkspaceCreateProposalFlow = () => {
    const { open, close } = useDialogContext();
    const router = useRouter();
    const route = useDaoRoute();

    // The wizard exits back to the current page, scope and filters included.
    const returnToQuery = useWizardReturnToQuery();

    // A single guard instance serves every DAO: the hook freezes its own `plugin` in a ref, but `check` merges the
    // parameters it is called with, and the permission dialog resolves the check from those.
    const { check: createProposalGuard } = usePermissionCheckGuard({
        permissionNamespace: 'proposal',
        slotId: GovernanceSlotId.GOVERNANCE_PERMISSION_CHECK_PROPOSAL_CREATION,
        daoId: '',
    });

    const handlePluginSelected = (
        account: IWorkspaceAccount,
        plugin: IDaoPlugin,
        query?: WorkspaceUrlQuery,
    ) => {
        createProposalGuard({
            plugin,
            daoId: account.id,
            onSuccess: () =>
                router.push(
                    proposalUrlUtils.getCreateProposalUrl(
                        route,
                        account,
                        plugin.address,
                        { ...returnToQuery, ...query },
                    ),
                ),
        });
    };

    return (
        account: IWorkspaceAccount,
        options: IUseWorkspaceCreateProposalFlowOptions,
    ) => {
        const { hasAccountStep, query } = options;

        const params: ISelectPluginDialogParams = {
            daoId: account.id,
            variant: 'process',
            onPluginSelected: (plugin) =>
                handlePluginSelected(account, plugin, query),
            onBack: hasAccountStep
                ? () => close(GovernanceDialogId.SELECT_PLUGIN)
                : undefined,
        };
        open(GovernanceDialogId.SELECT_PLUGIN, {
            params,
            stack: hasAccountStep,
        });
    };
};
