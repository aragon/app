import { parseSafeRecoveryContext } from './safeRecoveryContext';

describe('parseSafeRecoveryContext', () => {
    const address = `0x${'5a'.repeat(20)}`;
    const context = {
        safeAddress: address,
        chainId: 11_155_111,
        safeTxHash: `0x${'ab'.repeat(32)}`,
        reviewedTx: {
            to: address,
            value: '0',
            data: '0x',
            operation: 0,
            safeTxGas: '0',
            baseGas: '0',
            gasPrice: '0',
            gasToken: address,
            refundReceiver: address,
            nonce: '7',
        },
        proposal: {
            proposalId: 'proposal',
            pluginAddress: address,
            stageIndex: 0,
        },
    };

    it('returns the stored context', () => {
        expect(parseSafeRecoveryContext(context)).toEqual(context);
    });

    it('rejects malformed persisted envelope data', () => {
        expect(
            parseSafeRecoveryContext({
                ...context,
                reviewedTx: { ...context.reviewedTx, nonce: 'not-a-number' },
            }),
        ).toBeUndefined();
    });
});
