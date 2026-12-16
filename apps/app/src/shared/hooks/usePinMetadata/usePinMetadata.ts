'use client';

import { useCallback } from 'react';
import { usePinFile, usePinJson } from '@/shared/api/ipfsService/mutations';
import type { ITransactionDialogActionParams } from '@/shared/components/transactionDialog';

export interface IUsePinMetadataParams {
    /**
     * Builds the metadata JSON to pin, from the CID of the pinned logo when there is one. Memoize it, as it decides
     * whether `pinMetadata` is stable.
     */
    buildMetadata: (avatarCid?: string) => object;
    /**
     * Logo pinned before the metadata, its CID going into the metadata.
     */
    avatarFile?: File;
    /**
     * Called once the metadata is pinned.
     */
    onSuccess?: () => void;
}

export type PinMetadataStatus = 'idle' | 'pending' | 'error' | 'success';

export interface IUsePinMetadataResult {
    /**
     * Pins the logo, if any, then the metadata. A logo pinned by an earlier attempt is not pinned again.
     */
    pinMetadata: (params: ITransactionDialogActionParams) => void;
    /**
     * Status of the pinning as a whole, for a "Pin data on IPFS" transaction step.
     */
    status: PinMetadataStatus;
    /**
     * CID of the pinned metadata, once pinned.
     */
    metadataCid?: string;
    /**
     * CID of the pinned logo, once pinned.
     */
    avatarCid?: string;
}

/**
 * Pins the metadata of an account (name, description, links and logo) as one JSON on IPFS, the logo first when there
 * is one so the JSON can reference it. Drives the "Pin data on IPFS" step of the dialogs creating an account.
 */
export const usePinMetadata = (
    params: IUsePinMetadataParams,
): IUsePinMetadataResult => {
    const { buildMetadata, avatarFile, onSuccess } = params;

    const {
        data: metadataResult,
        status: metadataStatus,
        mutate: pinJson,
    } = usePinJson({ onSuccess });
    const {
        data: avatarResult,
        status: avatarStatus,
        mutate: pinFile,
    } = usePinFile();

    // Stable as long as `buildMetadata` is: the transaction dialog re-applies its steps whenever a step action changes.
    const pinMetadata = useCallback(
        (actionParams: ITransactionDialogActionParams) => {
            const pinJsonMetadata = (avatarCid?: string) =>
                pinJson({ body: buildMetadata(avatarCid) }, actionParams);

            if (avatarFile == null || avatarResult != null) {
                pinJsonMetadata(avatarResult?.IpfsHash);
                return;
            }

            pinFile(
                { body: avatarFile },
                {
                    ...actionParams,
                    onSuccess: ({ IpfsHash }) => pinJsonMetadata(IpfsHash),
                },
            );
        },
        [avatarFile, avatarResult, buildMetadata, pinFile, pinJson],
    );

    const getStatus = (): PinMetadataStatus => {
        if (avatarFile == null) {
            return metadataStatus;
        }

        if (avatarStatus === 'error' || metadataStatus === 'error') {
            return 'error';
        }

        if (avatarStatus === 'pending' || metadataStatus === 'pending') {
            return 'pending';
        }

        return metadataStatus === 'success' ? 'success' : 'idle';
    };

    return {
        pinMetadata,
        status: getStatus(),
        metadataCid: metadataResult?.IpfsHash,
        avatarCid: avatarResult?.IpfsHash,
    };
};
