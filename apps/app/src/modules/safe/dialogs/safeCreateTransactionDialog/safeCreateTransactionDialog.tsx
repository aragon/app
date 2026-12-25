'use client';

import { invariant } from '@aragon/gov-ui-kit';
import { useRef } from 'react';
import { proposalActionPreparationUtils } from '@/modules/governance/utils/proposalActionPreparationUtils';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { SafeSignatureDialog } from '../../components/safeSignatureDialog';
import { safeAnalyticsUtils } from '../../utils/safeAnalyticsUtils';
import {
    type IReadOwnerAuthorityParams,
    safeTransactionOperationUtils,
} from '../../utils/safeTransactionOperationUtils';
import type { ISafeCreateTransactionDialogProps } from './safeCreateTransactionDialog.api';

/**
 * Queues a transaction on a Safe with the signature of its first owner: one built from actions, or the rejection of a
 * nonce. One action is a plain call; several are batched into one delegate call to MultiSendCallOnly.
 */
export const SafeCreateTransactionDialog: React.FC<
    ISafeCreateTransactionDialogProps
> = (props) => {
    const { location } = props;

    invariant(
        location.params != null &&
            (location.params.rejectedNonce != null ||
                (location.params.actions?.length ?? 0) > 0),
        'SafeCreateTransactionDialog: required parameters must be set.',
    );

    const {
        network,
        safeAddress,
        actions = [],
        prepareActions,
        rejectedNonce,
        simulation,
        onCreated,
    } = location.params;

    const { close } = useDialogContext();

    // Preparing an action can upload its metadata, so the actions are prepared once, not each time the transaction is.
    const callsRef =
        useRef<
            Awaited<
                ReturnType<typeof proposalActionPreparationUtils.prepareActions>
            >
        >(undefined);

    const prepare = async (params: IReadOwnerAuthorityParams) => {
        if (rejectedNonce != null) {
            return safeTransactionOperationUtils.prepareRejection({
                ...params,
                rejectedNonce,
            });
        }

        const calls =
            callsRef.current ??
            (await proposalActionPreparationUtils.prepareActions({
                actions,
                prepareActions,
            }));
        callsRef.current = calls;

        return safeTransactionOperationUtils.prepareProposal({
            ...params,
            network,
            safeAddress,
            calls,
        });
    };

    const getAnalyticsProps = () => ({
        actionCount: actions.length,
        simulationStatus: safeAnalyticsUtils.getSimulationStatus(
            simulation,
            callsRef.current ?? [],
        ),
    });

    // Leaving a transaction that was or may have been queued hands over to the caller, so the same actions are not
    // submitted twice.
    const handleClose = (isSubmitted: boolean) => {
        close(location.id);

        if (isSubmitted) {
            onCreated?.();
        }
    };

    return (
        <SafeSignatureDialog
            action={rejectedNonce == null ? 'create' : 'reject'}
            getAnalyticsProps={getAnalyticsProps}
            isQueued={false}
            network={network}
            onClose={handleClose}
            prepare={prepare}
            safeAddress={safeAddress}
        />
    );
};
