'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useWizardReturnTo } from '@/modules/application/hooks/useWizardReturnTo';
import { SafeCreateTransactionWizard } from '@/modules/safe/components/safeCreateTransactionWizard';
import { useSafeOwnerGuard } from '@/modules/safe/hooks/useSafeOwnerGuard';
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
 * Hands the Safe account on the path to the Safe wizard; the layout has already 404'd any other account. A reader who is
 * not an owner of the Safe is sent back to the page the wizard was opened from. Once the transaction is created the
 * reader goes to the transactions of the scope they are on, where it shows as queued.
 */
export const WorkspaceCreateTransactionPageClient: React.FC<
    IWorkspaceCreateTransactionPageClientProps
> = (props) => {
    const { network, address } = props;

    const router = useRouter();
    const queryClient = useQueryClient();
    const { ws, scope } = useWorkspaceUrlParams();

    const returnTo = useWizardReturnTo();
    const { check: checkOwner } = useSafeOwnerGuard({
        network,
        safeAddress: address,
    });

    const transactionsUrl = workspaceUrlUtils.getSectionUrl('transactions', {
        ws,
        scope,
    });

    const hasCheckedOwnerRef = useRef(false);

    useEffect(() => {
        if (hasCheckedOwnerRef.current) {
            return;
        }

        hasCheckedOwnerRef.current = true;
        checkOwner({
            action: 'create',
            onError: () => router.push(returnTo ?? transactionsUrl),
        });
    }, [checkOwner, returnTo, router, transactionsUrl]);

    const handleCreated = () => {
        void queryClient.invalidateQueries({
            queryKey: [WorkspaceQueryServiceKey.TRANSACTIONS],
        });
        router.push(transactionsUrl);
    };

    return (
        <SafeCreateTransactionWizard
            network={network}
            onCreated={handleCreated}
            safeAddress={address}
        />
    );
};
