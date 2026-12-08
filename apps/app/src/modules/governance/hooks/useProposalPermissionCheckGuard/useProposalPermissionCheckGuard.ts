import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';
import { useWizardReturnTo } from '@/modules/application/hooks/useWizardReturnTo';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import { type IDao, useDao } from '@/shared/api/daoService';
import { useDaoPlugins } from '@/shared/hooks/useDaoPlugins';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import { usePermissionCheckGuard } from '../usePermissionCheckGuard';

export interface IUseProposalPermissionCheckGuardParams {
    /**
     * ID of the DAO to check permissions on.
     */
    daoId: string;
    /**
     * Plugin address used to create a proposal.
     */
    pluginAddress: string;
    /**
     * Tab to redirect to if permission check fails.
     * @default dashboard
     */
    redirectTab?: 'dashboard' | 'proposals' | 'settings';
    /**
     * Redirect target when the permission check fails, used instead of the `redirectTab` of the DAO.
     */
    exitPath?: string;
}

/**
 * Guards the create-proposal wizards: runs the proposal-creation permission check of the plugin and, when it fails,
 * redirects to the `redirectTab` of the DAO (or to `exitPath` when given). A wizard opened with a `returnTo` path exits
 * there instead, as its close link does.
 */
export const useProposalPermissionCheckGuard = (
    params: IUseProposalPermissionCheckGuardParams,
) => {
    const {
        daoId,
        pluginAddress,
        redirectTab = 'dashboard',
        exitPath,
    } = params;

    const router = useRouter();
    const route = useDaoRoute();
    const returnTo = useWizardReturnTo();

    // The plugin is undefined when the DAO is not loaded yet or the plugin address is
    // unknown (e.g. a stale link to an uninstalled process) — the guard is skipped then.
    const plugin = useDaoPlugins({
        daoId,
        pluginAddress,
        includeLinkedAccounts: true,
    })?.[0]?.meta;

    const { data: dao } = useDao({ urlParams: { id: daoId } });

    // Use ref to avoid recreating the callback when dao changes
    const daoRef = useRef(dao);
    daoRef.current = dao;

    // The tab of the DAO on a DAO route; inside a workspace, the section of the workspace scoped by the carried
    // selection, or the settings of the account.
    const getRedirectTabUrl = useCallback(
        (currentDao?: IDao) =>
            redirectTab === 'settings'
                ? currentDao &&
                  workspaceUrlUtils.getDaoAccountUrl(
                      route,
                      currentDao,
                      'settings',
                  )
                : workspaceUrlUtils.getDaoSectionUrl(
                      route,
                      redirectTab === 'dashboard' ? 'overview' : redirectTab,
                      currentDao,
                  ),
        [route, redirectTab],
    );

    const handlePermissionCheckError = useCallback(
        () =>
            router.push(
                returnTo ?? exitPath ?? getRedirectTabUrl(daoRef.current)!,
            ),
        [router, returnTo, exitPath, getRedirectTabUrl],
    );

    const { check: createProposalGuard, result: canCreateProposal } =
        usePermissionCheckGuard({
            permissionNamespace: 'proposal',
            slotId: GovernanceSlotId.GOVERNANCE_PERMISSION_CHECK_PROPOSAL_CREATION,
            onError: handlePermissionCheckError,
            plugin,
            daoId,
        });

    // Use ref to track if the guard has already been called
    const hasCalledGuardRef = useRef(false);

    useEffect(() => {
        if (
            plugin != null &&
            !canCreateProposal &&
            !hasCalledGuardRef.current
        ) {
            hasCalledGuardRef.current = true;
            createProposalGuard();
        }
    }, [plugin, canCreateProposal, createProposalGuard]);
};
