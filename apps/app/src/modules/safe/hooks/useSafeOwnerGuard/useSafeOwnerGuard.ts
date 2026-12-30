import { useCallback } from 'react';
import { useConnectedWalletGuard } from '@/modules/application/hooks/useConnectedWalletGuard';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { SafeDialogId } from '../../constants/safeDialogId';
import type { ISafePermissionCheckDialogParams } from '../../dialogs/safePermissionCheckDialog';
import { type IUseIsSafeOwnerParams, useIsSafeOwner } from '../useIsSafeOwner';

export interface ISafeOwnerGuardCheckParams
    extends Pick<
        ISafePermissionCheckDialogParams,
        'action' | 'onSuccess' | 'onError'
    > {}

/**
 * Lets an action continue only for an owner of the Safe: asks to connect a wallet first, then tells a wallet that is not
 * an owner why it cannot.
 */
export const useSafeOwnerGuard = (params: IUseIsSafeOwnerParams) => {
    const { network, safeAddress } = params;

    const { open } = useDialogContext();
    const { isOwner } = useIsSafeOwner({ network, safeAddress });
    const { check: checkWalletConnection } = useConnectedWalletGuard();

    const check = useCallback(
        (checkParams: ISafeOwnerGuardCheckParams) => {
            const { onSuccess, onError } = checkParams;
            const dialogParams: ISafePermissionCheckDialogParams = {
                ...checkParams,
                network,
                safeAddress,
            };

            // A wallet connected just now is not known here yet, so the dialog checks it.
            checkWalletConnection({
                onSuccess: () =>
                    isOwner
                        ? onSuccess?.()
                        : open(SafeDialogId.PERMISSION_CHECK, {
                              params: dialogParams,
                          }),
                onError,
            });
        },
        [checkWalletConnection, isOwner, network, open, safeAddress],
    );

    return { check };
};
