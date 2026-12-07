import { addressUtils, type IBreadcrumbsLink } from '@aragon/gov-ui-kit';
import { useContext } from 'react';
import type { IDao } from '@/shared/api/daoService';
import { useWorkspace, WorkspaceAccountType } from '../../api/workspaceService';
import { WorkspaceAccountAvatar } from '../../components/workspaceAccountAvatar';
import { workspaceAliasUtils } from '../../utils/workspaceAliasUtils';
import {
    type IWorkspaceUrlParams,
    workspaceUrlUtils,
} from '../../utils/workspaceUrlUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';
import { CurrentWorkspaceIdContext } from '../useCurrentWorkspaceId';
import { useWorkspaceAccountName } from '../useWorkspaceAccountText';

export interface IUseWorkspaceAccountBreadcrumbParams {
    /**
     * DAO of the account the detail page belongs to, undefined while it loads.
     */
    dao?: IDao;
    /**
     * Workspace selection of the page, set only when the page runs inside a workspace.
     */
    workspaceParams?: IWorkspaceUrlParams;
}

/**
 * Leading breadcrumb of a workspace detail page (Account / List / Object): the account the object belongs to, with
 * its avatar, linking to the dashboard of that account.
 *
 * Only set on "All accounts". There the list mixes the objects of every account, so the trail names the one this
 * object belongs to. Scoped to an account, the selector already names it and the trail starts at the list. Following
 * the crumb scopes the selector to the account, which is allowed as the account is a first-class object.
 *
 * The label follows the account rows (`useWorkspaceAccountName`): your name for the account, else the indexed name,
 * else what the address book knows, else the truncated address. The page renders only once `WorkspaceGate` has read the
 * workspace under the same query, so the workspace name is there from the first render.
 * @returns The account breadcrumb, or undefined outside a workspace, on a scoped selection and while the DAO loads.
 */
export const useWorkspaceAccountBreadcrumb = (
    params: IUseWorkspaceAccountBreadcrumbParams,
): IBreadcrumbsLink | undefined => {
    const { dao, workspaceParams } = params;

    const isAllAccounts =
        workspaceParams != null && workspaceParams.scope == null;
    const ws = workspaceParams?.ws;

    // Provided by `WorkspaceGate`, which has already resolved it (`ws`, else the default workspace); null outside it.
    const workspaceId = useContext(CurrentWorkspaceIdContext);

    const { data: workspace } = useWorkspace(
        { urlParams: { id: workspaceId ?? '' } },
        { enabled: isAllAccounts && workspaceId != null },
    );

    // An empty name, which the backend returns for unnamed DAOs, falls back like a missing one.
    const name = useWorkspaceAccountName(dao, dao?.name || undefined);

    if (!isAllAccounts || dao == null) {
        return undefined;
    }

    const { network, address } = dao;
    // Undefined for an account the workspace does not hold, e.g. the linked account of a proposal.
    const account = workspace?.accounts.find((workspaceAccount) =>
        workspaceUtils.isSameNetworkAddress(workspaceAccount, {
            network,
            address,
        }),
    );

    const label = name ?? addressUtils.truncateAddress(address);

    return {
        label,
        href: workspaceUrlUtils.getSectionUrl('overview', {
            ws,
            scope: workspaceUrlUtils.buildScope({ network, address }),
        }),
        avatar: (
            <WorkspaceAccountAvatar
                avatar={
                    workspaceAliasUtils.find(
                        workspace?.aliases,
                        address,
                        network,
                    )?.avatar ?? dao.avatar
                }
                name={name}
                size="sm"
                type={account?.type ?? WorkspaceAccountType.DAO}
            />
        ),
    };
};
