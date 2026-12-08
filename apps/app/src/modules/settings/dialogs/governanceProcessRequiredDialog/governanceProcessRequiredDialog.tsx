'use client';

import { Dialog, EmptyState, invariant } from '@aragon/gov-ui-kit';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { GovernanceSlotId } from '@/modules/governance/constants/moduleSlots';
import { usePermissionCheckGuard } from '@/modules/governance/hooks/usePermissionCheckGuard';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import { type IDaoPlugin, useDao } from '@/shared/api/daoService';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';

export interface IGovernanceProcessRequiredDialogParams {
    /**
     * ID of the DAO.
     */
    daoId: string;
    /**
     * The plugin used for creating the publish process proposal.
     */
    plugin: IDaoPlugin;
    /**
     * Title of the dialog.
     */
    title: string;
}

export interface IGovernanceProcessRequiredDialogProps
    extends IDialogComponentProps<IGovernanceProcessRequiredDialogParams> {}

export const GovernanceProcessRequiredDialog: React.FC<
    IGovernanceProcessRequiredDialogProps
> = (props) => {
    const { location } = props;
    invariant(
        location.params != null,
        'GovernanceProcessRequiredDialog: required parameters must be set.',
    );

    const { daoId, plugin, title } = location.params;

    const router = useRouter();
    const { t } = useTranslations();
    const route = useDaoRoute();
    const { close } = useDialogContext();

    const { data: dao } = useDao({ urlParams: { id: daoId } });
    // The wizard of the DAO, or of the workspace account when the dialog was opened inside a workspace.
    const createProcessUrl =
        dao == null
            ? undefined
            : workspaceUrlUtils.getDaoAccountUrl(
                  route,
                  dao,
                  `create/${plugin.address}/process`,
              );

    const handlePermissionGuardSuccess = useCallback(() => {
        router.push(createProcessUrl!);
        close();
    }, [router, createProcessUrl, close]);

    const { check: createProcessGuard, result: canCreateProcess } =
        usePermissionCheckGuard({
            permissionNamespace: 'proposal',
            slotId: GovernanceSlotId.GOVERNANCE_PERMISSION_CHECK_PROPOSAL_CREATION,
            onSuccess: handlePermissionGuardSuccess,
            plugin,
            daoId,
        });

    const handleCreateProcessClick = () => {
        if (canCreateProcess) {
            close();
        }

        createProcessGuard();
    };

    return (
        <>
            <Dialog.Header onClose={() => close()} title={title} />
            <Dialog.Content className="flex flex-col items-center gap-group">
                <EmptyState
                    description={t(
                        'app.settings.governanceProcessRequiredDialog.feedback.description',
                    )}
                    heading={t(
                        'app.settings.governanceProcessRequiredDialog.feedback.title',
                    )}
                    objectIllustration={{ object: 'USERS' }}
                    primaryButton={{
                        label: t(
                            'app.settings.governanceProcessRequiredDialog.feedback.action',
                        ),
                        href: canCreateProcess ? createProcessUrl : undefined,
                        onClick: handleCreateProcessClick,
                    }}
                />
            </Dialog.Content>
        </>
    );
};
