'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { SafeCreateTransactionWizard } from '@/modules/safe/components/safeCreateTransactionWizard';
import type { Network } from '@/shared/api/daoService';
import { WorkspaceQueryServiceKey } from '../../api/workspaceQueryService';
import { useWorkspaceUrlParams } from '../../hooks/useWorkspaceUrlParams';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';

export interface IWorkspaceCreateTransactionPageClientProps {
    /**
     * Network of the Safe account on the path.
     */
    network: Network;
    /**
     * Address of the Safe account on the path.
     */
    address: string;
}

/**
 * Hands the Safe account on the path to the Safe wizard; the layout has already 404'd any other account. Once the
 * transaction is created the reader goes to the transactions of the scope they are on, where it shows as queued.
 */
export const WorkspaceCreateTransactionPageClient: React.FC<
    IWorkspaceCreateTransactionPageClientProps
> = (props) => {
    const { network, address } = props;

    const router = useRouter();
    const queryClient = useQueryClient();
    const { ws, scope } = useWorkspaceUrlParams();

    const handleCreated = () => {
        void queryClient.invalidateQueries({
            queryKey: [WorkspaceQueryServiceKey.TRANSACTIONS],
        });
        router.push(
            workspaceUrlUtils.getSectionUrl('transactions', { ws, scope }),
        );
    };

    return (
        <SafeCreateTransactionWizard
            network={network}
            onCreated={handleCreated}
            safeAddress={address}
        />
    );
};
