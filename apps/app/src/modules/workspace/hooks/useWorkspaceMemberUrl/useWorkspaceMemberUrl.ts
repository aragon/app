'use client';

import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { useWorkspaceAccounts } from '../../api/workspaceQueryService';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';

/**
 * Member page of an address on the account of the current route (for a dialog, the route it was opened on), keeping
 * the workspace selection.
 *
 * Only a DAO has member pages: on a Safe account `WorkspaceAccountMemberDetailsPage` is a 404. A legacy DAO route
 * always names a DAO; on an account route the account is looked up with the single-account query `WorkspaceGate` and
 * `WorkspaceExternalAccountBanner` read, and there is no URL until the lookup says it is a DAO.
 * @param address - Address of the member.
 * @returns The member URL, or undefined when the route names no DAO account or no address is given.
 */
export const useWorkspaceMemberUrl = (address?: string): string | undefined => {
    const route = useDaoRoute();
    const { account } = route;
    const isLookedUp = route.kind === 'workspace' && account != null;

    const { data: accountInfos } = useWorkspaceAccounts(
        { body: { accounts: isLookedUp ? [account] : [] } },
        { enabled: isLookedUp },
    );

    if (account == null || address == null) {
        return undefined;
    }

    // The lookup names a single account, so its only entry is that account.
    const isDao =
        route.kind === 'dao' ||
        workspaceUtils.getAccountType(accountInfos?.[0]) ===
            WorkspaceAccountType.DAO;

    return isDao
        ? workspaceUrlUtils.getMemberUrl(route, account, address)
        : undefined;
};
