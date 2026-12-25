'use client';

import { Dialog, invariant } from '@aragon/gov-ui-kit';
import { useCallback, useEffect } from 'react';
import { PermissionsDefinitionList } from '@/modules/governance/components/permissionsDefinitionList';
import type { Network } from '@/shared/api/daoService';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useIsSafeOwner } from '../../hooks/useIsSafeOwner';

export interface ISafePermissionCheckDialogParams {
    /**
     * Action the wallet is checked for, which only decides the texts.
     */
    action: 'create' | 'reject' | 'approve';
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe.
     */
    safeAddress: string;
    /**
     * Called when the connected wallet is an owner of the Safe.
     */
    onSuccess?: () => void;
    /**
     * Called when the dialog is left without that.
     */
    onError?: () => void;
}

export interface ISafePermissionCheckDialogProps
    extends IDialogComponentProps<ISafePermissionCheckDialogParams> {}

const translationKey = 'app.safe.safePermissionCheckDialog';

/**
 * Checks that the connected wallet is an owner of the Safe, and tells the reader when it is not.
 */
export const SafePermissionCheckDialog: React.FC<
    ISafePermissionCheckDialogProps
> = (props) => {
    const { location } = props;

    invariant(
        location.params != null,
        'SafePermissionCheckDialog: required parameters must be set.',
    );

    const { action, network, safeAddress, onSuccess, onError } =
        location.params;

    const { t } = useTranslations();
    const { close, updateOptions } = useDialogContext();
    const { isOwner, isLoading, isUnknown } = useIsSafeOwner({
        network,
        safeAddress,
    });

    // Owners that cannot be read are no reason to turn the wallet away: the action reads them again from the chain.
    const isAllowed = isOwner || isUnknown;
    const isChecking = isLoading || isAllowed;

    const handleClose = useCallback(() => {
        close(location.id);
        onError?.();
    }, [close, location.id, onError]);

    useEffect(() => {
        if (isAllowed) {
            close(location.id);
            onSuccess?.();
        }
    }, [isAllowed, close, location.id, onSuccess]);

    useEffect(() => {
        updateOptions({ onClose: handleClose });
    }, [handleClose, updateOptions]);

    const settings = [
        [
            {
                term: t(`${translationKey}.ownership`),
                definition: t(`${translationKey}.notOwner`),
            },
        ],
    ];

    return (
        <>
            <Dialog.Header
                description={
                    isChecking
                        ? undefined
                        : t(`${translationKey}.${action}.description`)
                }
                title={
                    isChecking
                        ? t('app.governance.permissionCheckDialog.loading')
                        : t(`${translationKey}.${action}.title`)
                }
            />
            <Dialog.Content className="pb-inset-surface-flat">
                <PermissionsDefinitionList
                    isLoading={isChecking}
                    isRestricted={true}
                    settings={settings}
                />
            </Dialog.Content>
            <Dialog.Footer
                primaryAction={
                    isChecking
                        ? undefined
                        : {
                              label: t(
                                  'app.governance.permissionCheckDialog.action',
                              ),
                              onClick: handleClose,
                          }
                }
            />
        </>
    );
};
