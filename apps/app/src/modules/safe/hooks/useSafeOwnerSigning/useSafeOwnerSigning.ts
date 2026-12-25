'use client';

import { useCallback, useRef } from 'react';
import type { Network } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import {
    SafeProtocolKitError,
    safeProtocolKitUtils,
} from '../../utils/safeProtocolKitUtils';
import {
    type IBuildSafeTransactionParams,
    type ICanSignParams,
    type IReadOwnerAuthorityParams,
    type ISignSafeTransactionParams,
    type ISubmitSafeSignatureParams,
    SafeOperationError,
    SafeSignatureSubmission,
    safeTransactionOperationUtils,
} from '../../utils/safeTransactionOperationUtils';

export interface IUseSafeOwnerSigningParams {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe the owner signs for.
     */
    safeAddress: string;
}

export interface ISignAndSubmitParams
    extends Omit<ISignSafeTransactionParams, 'chainId'> {
    /**
     * Hash of the transaction, under which an uncertain submission is reconciled.
     */
    safeTxHash: string;
    /**
     * Sends the signature to the Safe transaction service: a confirmation or a proposal.
     */
    submit: (
        signature: ISubmitSafeSignatureParams,
    ) => Promise<SafeSignatureSubmission>;
}

const translationKey = 'app.safe.safeOwnerSigning';

/**
 * The operations a dialog needs to have a Safe owner sign a transaction, with translated errors, and the memory of a
 * submission that may or may not have landed. Callers keep their own state machine and translate the returned outcome
 * into it.
 */
export const useSafeOwnerSigning = (params: IUseSafeOwnerSigningParams) => {
    const { network, safeAddress } = params;

    const { t } = useTranslations();
    const chainId = networkDefinitions[network].id;

    // A ref rather than state: nothing renders it, and error handlers read it synchronously before a re-render.
    const uncertainSignatureRef = useRef<ISubmitSafeSignatureParams>(undefined);

    /**
     * Runs an operation, and translates the reason of a failed check.
     */
    const run = useCallback(
        async <TResult>(
            operation: () => Promise<TResult>,
        ): Promise<TResult> => {
            try {
                return await operation();
            } catch (error: unknown) {
                if (
                    error instanceof SafeProtocolKitError ||
                    error instanceof SafeOperationError
                ) {
                    throw new Error(t(`${translationKey}.${error.reason}`), {
                        cause: error,
                    });
                }

                throw error;
            }
        },
        [t],
    );

    /**
     * Protocol kit signing as the owner through the connected wallet.
     */
    const getProtocolKit = useCallback(
        (owner: string) =>
            run(() =>
                safeProtocolKitUtils.initForOwner({
                    owner,
                    chainId,
                    safeAddress,
                }),
            ),
        [chainId, run, safeAddress],
    );

    const readOwnerAuthority = useCallback(
        (authorityParams: IReadOwnerAuthorityParams) =>
            run(() =>
                safeTransactionOperationUtils.readOwnerAuthority(
                    authorityParams,
                ),
            ),
        [run],
    );

    /**
     * Refuses an owner whose signature the Safe cannot verify.
     */
    const assertCanSign = useCallback(
        async (signParams: Omit<ICanSignParams, 'chainId'>) => {
            const canSign = await safeTransactionOperationUtils.canSign({
                ...signParams,
                chainId,
            });

            if (!canSign) {
                throw new Error(
                    t(`${translationKey}.unsupportedContractOwner`),
                );
            }
        },
        [chainId, t],
    );

    const buildSafeTransaction = useCallback(
        (buildParams: IBuildSafeTransactionParams) =>
            run(() =>
                safeTransactionOperationUtils.buildSafeTransaction(buildParams),
            ),
        [run],
    );

    /**
     * Signs the transaction as the owner and submits the signature, remembering a submission without a definitive
     * answer. A refusal from the service is thrown.
     */
    const signAndSubmit = useCallback(
        async (
            submitParams: ISignAndSubmitParams,
        ): Promise<SafeSignatureSubmission> => {
            const { safeTxHash, submit, ...signParams } = submitParams;

            const signature = await run(() =>
                safeTransactionOperationUtils.sign({ ...signParams, chainId }),
            );
            const submitted: ISubmitSafeSignatureParams = {
                network,
                safeAddress,
                safeTxHash,
                owner: signParams.owner,
                signature,
            };
            const submission = await submit(submitted);

            if (submission === SafeSignatureSubmission.UNCERTAIN) {
                uncertainSignatureRef.current = submitted;
            }

            return submission;
        },
        [chainId, network, run, safeAddress],
    );

    /**
     * Checks again whether the uncertain submission landed, and forgets it once it did.
     */
    const recheck = useCallback(async (): Promise<boolean> => {
        const submitted = uncertainSignatureRef.current;

        if (submitted == null) {
            return false;
        }

        const submission =
            await safeTransactionOperationUtils.recheckSubmission(submitted);

        if (submission === SafeSignatureSubmission.UNCERTAIN) {
            return false;
        }

        uncertainSignatureRef.current = undefined;

        return true;
    }, []);

    /**
     * Whether a submission that may have landed is still unresolved. Read synchronously, so an error handler running
     * before a re-render keeps the submission re-checkable rather than reporting a plain error.
     */
    const hasUncertainSignature = useCallback(
        () => uncertainSignatureRef.current != null,
        [],
    );

    return {
        getProtocolKit,
        readOwnerAuthority,
        assertCanSign,
        buildSafeTransaction,
        signAndSubmit,
        recheck,
        hasUncertainSignature,
    };
};
