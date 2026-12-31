import {
    concatHex,
    encodeFunctionData,
    encodePacked,
    type Hex,
    size,
    slice,
} from 'viem';
import { generateSafeMultisigTransaction } from '@/plugins/safeMultisigPlugin/testUtils';
import { safeMultiSendAbi } from '../safeTransactionEnvelopeUtils';
import {
    SafeTransactionWarning,
    safeTransactionWarningUtils,
} from './safeTransactionWarningUtils';

describe('safeTransactionWarning utils', () => {
    const target: Hex = `0x${'11'.repeat(20)}`;
    // MultiSendCallOnly v1.4.1, canonical.
    const multiSendCallOnly = '0x9641d764fc13c8B624c04430C7356C1C7C8102e2';

    const packCall = (operation: 0 | 1, to = target, data: Hex = '0x1234') =>
        encodePacked(
            ['uint8', 'address', 'uint256', 'uint256', 'bytes'],
            [operation, to, BigInt(0), BigInt(size(data)), data],
        );

    const encodeBatch = (...calls: Hex[]) =>
        encodeFunctionData({
            abi: safeMultiSendAbi,
            functionName: 'multiSend',
            args: [concatHex(calls)],
        });

    const generateBatch = (data: Hex) =>
        generateSafeMultisigTransaction({
            to: multiSendCallOnly,
            operation: 1,
            data,
        });

    describe('getWarnings', () => {
        it('gives no warning about a call', () => {
            const transaction = generateSafeMultisigTransaction({
                to: target,
                operation: 0,
                data: '0x1234',
            });

            expect(
                safeTransactionWarningUtils.getWarnings(transaction),
            ).toEqual([]);
        });

        it('gives no warning about calls batched by a contract of Safe', () => {
            const transaction = generateBatch(
                encodeBatch(packCall(0), packCall(0)),
            );

            expect(
                safeTransactionWarningUtils.getWarnings(transaction),
            ).toEqual([]);
        });

        it.each([
            {
                label: 'the transaction',
                transaction: generateSafeMultisigTransaction({
                    to: target,
                    operation: 1,
                    data: '0x1234',
                }),
            },
            {
                label: 'a call of a batch',
                transaction: generateBatch(
                    encodeBatch(packCall(0), packCall(1)),
                ),
            },
        ])('warns when $label runs the code of another contract', (params) => {
            expect(
                safeTransactionWarningUtils.getWarnings(params.transaction),
            ).toEqual([SafeTransactionWarning.EXTERNAL_CODE]);
        });

        it('warns about a batch that cannot be read in full', () => {
            const truncated = slice(packCall(0), 0, -1);
            const transaction = generateBatch(
                encodeBatch(packCall(0), truncated),
            );

            expect(
                safeTransactionWarningUtils.getWarnings(transaction),
            ).toEqual([SafeTransactionWarning.INCOMPLETE_ACTION]);
        });

        it('warns about a gas refund, but not on the action', () => {
            const transaction = generateSafeMultisigTransaction({
                to: target,
                operation: 0,
                data: '0x1234',
                gasPrice: '1',
            });

            expect(
                safeTransactionWarningUtils.getWarnings(transaction),
            ).toEqual([SafeTransactionWarning.GAS_REFUND]);
            expect(
                safeTransactionWarningUtils.getActionWarnings(transaction),
            ).toEqual([[]]);
        });
    });

    describe('getActionWarnings', () => {
        const { EXTERNAL_CODE, INCOMPLETE_ACTION } = SafeTransactionWarning;
        const truncatedBatch = encodeBatch(slice(packCall(0), 0, -1));

        it('marks only the calls of a batch that need caution', () => {
            const transaction = generateBatch(
                encodeBatch(
                    packCall(0),
                    packCall(1),
                    packCall(1, multiSendCallOnly, truncatedBatch),
                ),
            );

            expect(
                safeTransactionWarningUtils.getActionWarnings(transaction),
            ).toEqual([[], [EXTERNAL_CODE], [INCOMPLETE_ACTION]]);
        });

        it('marks every call of a batch run by an unknown contract', () => {
            const transaction = generateSafeMultisigTransaction({
                to: target,
                operation: 1,
                data: encodeBatch(packCall(0), packCall(0)),
            });

            expect(
                safeTransactionWarningUtils.getActionWarnings(transaction),
            ).toEqual([[EXTERNAL_CODE], [EXTERNAL_CODE]]);
        });

        it.each([
            {
                label: 'a batch that cannot be read in full',
                transaction: generateBatch(truncatedBatch),
                expected: [[INCOMPLETE_ACTION]],
            },
            {
                label: 'an empty batch',
                transaction: generateBatch(encodeBatch()),
                expected: [[]],
            },
            {
                label: 'a single delegate call',
                transaction: generateSafeMultisigTransaction({
                    to: target,
                    operation: 1,
                    data: '0x1234',
                }),
                expected: [[EXTERNAL_CODE]],
            },
        ])('takes $label as one action', ({ transaction, expected }) => {
            expect(
                safeTransactionWarningUtils.getActionWarnings(transaction),
            ).toEqual(expected);
        });
    });

    describe('collectCalls', () => {
        it('lists the calls of nested batches after the batch, with their level', () => {
            const inner = encodeBatch(packCall(0));
            const transaction = generateBatch(
                encodeBatch(packCall(1, multiSendCallOnly, inner), packCall(0)),
            );

            const { calls, isComplete } =
                safeTransactionWarningUtils.collectCalls(transaction);

            expect(calls.map(({ depth }) => depth)).toEqual([0, 1, 2, 1]);
            expect(isComplete).toBeTruthy();
        });
    });
});
