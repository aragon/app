'use client';

import { AddressOutput, invariant } from '@aragon/gov-ui-kit';
import type { Hex } from 'viem';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { useWalletConnected } from '@/modules/application/hooks/useWalletConnected';
import { CreateDaoDialogId } from '@/modules/createDao/constants/createDaoDialogId';
import type { ICreateProcessDetailsDialogParams } from '@/modules/createDao/dialogs/createProcessDetailsDialog';
import { daoMembersPageFilterParam } from '@/modules/governance/pages/daoMembersPage';
import {
    type IWorkspaceUrlParams,
    workspaceUrlUtils,
} from '@/modules/workspace/utils/workspaceUrlUtils';
import type { IDao } from '@/shared/api/daoService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useAdminStatus } from '@/shared/hooks/useAdminStatus';
import { daoUtils } from '@/shared/utils/daoUtils';
import { AdminOnboarding } from './adminOnboarding';
import { NonAdminOnboarding } from './nonAdminOnboarding';

export interface IDashboardOnboardingProps {
    /**
     * The DAO data.
     */
    dao: IDao;
    /**
     * Workspace selection of the page, set when the dashboard is the overview of a workspace account.
     */
    workspaceParams?: IWorkspaceUrlParams;
}

export const DashboardOnboarding: React.FC<IDashboardOnboardingProps> = (
    props,
) => {
    const { dao, workspaceParams } = props;

    const { open } = useDialogContext();
    const { address } = useWalletAccount();
    const isConnected = useWalletConnected();

    const {
        isAdminMember,
        adminPlugin,
        isLoading: isAdminMemberLoading,
    } = useAdminStatus({
        daoId: dao.id,
        network: dao.network,
    });

    const displayName = address ? (
        <AddressOutput address={address} />
    ) : undefined;

    const daoUrl = daoUtils.getDaoUrl(dao)!;

    const handleAddGovernance = () => {
        invariant(
            adminPlugin != null,
            'DashboardOnboarding: admin plugin is expected.',
        );
        const params: ICreateProcessDetailsDialogParams = {
            daoUrl,
            pluginAddress: adminPlugin.address as Hex,
        };
        open(CreateDaoDialogId.CREATE_PROCESS_DETAILS, { params });
    };

    // To avoid rendering NonAdminOnboarding first even if user is a member
    // If not connected, NonAdminOnboarding should be rendered
    if (isConnected && isAdminMemberLoading) {
        return null;
    }

    if (isAdminMember) {
        return (
            <AdminOnboarding
                displayName={displayName}
                onAddGovernance={handleAddGovernance}
            />
        );
    }

    // Inside a workspace the members are the section of the workspace, scoped to this DAO by the carried selection.
    const viewAdminsHref =
        workspaceParams == null
            ? `${daoUrl}/members?${daoMembersPageFilterParam}=${adminPlugin?.slug ?? ''}`
            : workspaceUrlUtils.getSectionUrl('members', workspaceParams, {
                  [daoMembersPageFilterParam]: adminPlugin?.slug,
              });

    return (
        <NonAdminOnboarding
            daoName={dao.name}
            displayName={displayName}
            viewAdminsHref={viewAdminsHref}
        />
    );
};
