import { addressUtils } from '@aragon/gov-ui-kit';
import { type Hex, isHex } from 'viem';
import type { ISafeTransactionEnvelope } from '@/modules/safe/utils/safeTransactionEnvelopeUtils';
import {
    isRecord,
    isUnsignedIntegerString,
} from '@/shared/api/safeService/domain/safeDomainUtils';

/**
 * Serializable identity needed to recover a Safe execution after its receipt read or the dialog
 * itself is gone. Signatures are intentionally excluded: they are wallet-authorisation material,
 * not reload state.
 */
export interface ISafeRecoveryContext {
    safeAddress: Hex;
    chainId: number;
    safeTxHash: string;
    reviewedTx: ISafeTransactionEnvelope;
    proposal: {
        proposalId: string;
        pluginAddress: Hex;
        stageIndex: number;
    };
}

const isSafeTransactionEnvelope = (
    value: unknown,
): value is ISafeTransactionEnvelope => {
    if (!isRecord(value)) {
        return false;
    }

    return (
        typeof value.to === 'string' &&
        addressUtils.isAddress(value.to) &&
        isUnsignedIntegerString(value.value) &&
        typeof value.data === 'string' &&
        isHex(value.data) &&
        (value.operation === 0 || value.operation === 1) &&
        isUnsignedIntegerString(value.safeTxGas) &&
        isUnsignedIntegerString(value.baseGas) &&
        isUnsignedIntegerString(value.gasPrice) &&
        typeof value.gasToken === 'string' &&
        addressUtils.isAddress(value.gasToken) &&
        typeof value.refundReceiver === 'string' &&
        addressUtils.isAddress(value.refundReceiver) &&
        isUnsignedIntegerString(value.nonce)
    );
};

/**
 * Validates persisted recovery data before any hash, address, or envelope value reaches a Safe
 * client or receipt verifier.
 */
export const parseSafeRecoveryContext = (
    value: unknown,
): ISafeRecoveryContext | undefined => {
    if (!isRecord(value) || !isSafeTransactionEnvelope(value.reviewedTx)) {
        return undefined;
    }

    const proposal = value.proposal;
    if (
        !isRecord(proposal) ||
        typeof proposal.proposalId !== 'string' ||
        proposal.proposalId.length === 0 ||
        typeof proposal.pluginAddress !== 'string' ||
        !addressUtils.isAddress(proposal.pluginAddress) ||
        typeof proposal.stageIndex !== 'number' ||
        !Number.isInteger(proposal.stageIndex) ||
        proposal.stageIndex < 0
    ) {
        return undefined;
    }

    if (
        typeof value.safeAddress !== 'string' ||
        !addressUtils.isAddress(value.safeAddress) ||
        typeof value.chainId !== 'number' ||
        !Number.isInteger(value.chainId) ||
        value.chainId <= 0 ||
        typeof value.safeTxHash !== 'string' ||
        !isHex(value.safeTxHash) ||
        value.safeTxHash.length !== 66
    ) {
        return undefined;
    }

    return {
        safeAddress: value.safeAddress as Hex,
        chainId: value.chainId,
        safeTxHash: value.safeTxHash,
        reviewedTx: value.reviewedTx,
        proposal: {
            proposalId: proposal.proposalId,
            pluginAddress: proposal.pluginAddress as Hex,
            stageIndex: proposal.stageIndex,
        },
    };
};
