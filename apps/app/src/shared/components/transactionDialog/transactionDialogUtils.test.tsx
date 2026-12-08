import type { UseQueryReturnType } from 'wagmi/query';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import { TransactionDialogStep } from './transactionDialog.api';
import { transactionDialogUtils } from './transactionDialogUtils';

describe('transactionDialog utils', () => {
    describe('queryToStepState', () => {
        it('returns pending when query status is pending and fetch status is fetching', () => {
            expect(
                transactionDialogUtils.queryToStepState('pending', 'fetching'),
            ).toEqual('pending');
        });

        it('returns idle when query status is pending but fetch status is idle', () => {
            expect(
                transactionDialogUtils.queryToStepState('pending', 'idle'),
            ).toEqual('idle');
        });

        it.each([{ queryStatus: 'success' }, { queryStatus: 'error' }])(
            'returns $queryStatus when query status is $queryStatus',
            ({ queryStatus }) => {
                const result = transactionDialogUtils.queryToStepState(
                    queryStatus as UseQueryReturnType['status'],
                    'idle',
                );
                expect(result).toEqual(queryStatus);
            },
        );
    });

    describe('isTransactionInFlight', () => {
        it.each([
            { stepId: TransactionDialogStep.CONFIRM, state: 'pending' },
            { stepId: TransactionDialogStep.CONFIRM, state: 'success' },
            { stepId: TransactionDialogStep.INDEXING, state: 'pending' },
            { stepId: TransactionDialogStep.INDEXING, state: 'success' },
        ] as const)(
            'returns true for the $stepId step in $state state',
            ({ stepId, state }) => {
                expect(
                    transactionDialogUtils.isTransactionInFlight(stepId, state),
                ).toBeTruthy();
            },
        );

        it.each([
            { stepId: TransactionDialogStep.APPROVE, state: 'pending' },
            { stepId: TransactionDialogStep.CONFIRM, state: 'error' },
            { stepId: TransactionDialogStep.INDEXING, state: 'warning' },
            { stepId: undefined, state: undefined },
        ] as const)(
            'returns false for the $stepId step in $state state',
            ({ stepId, state }) => {
                expect(
                    transactionDialogUtils.isTransactionInFlight(stepId, state),
                ).toBeFalsy();
            },
        );
    });

    describe('getTransactionErrorLabel', () => {
        it('maps a replacement-underpriced error to its specific label key', () => {
            const error = new Error(
                'An internal error was received. Details: RPC Custom eth_sendRawTransaction: replacement transaction underpriced',
            );
            expect(
                transactionDialogUtils.getTransactionErrorLabel(error),
            ).toEqual(
                'app.shared.transactionDialog.error.replacementUnderpriced',
            );
        });

        it('returns undefined for an unknown error so the generic step label is used', () => {
            const error = new Error('something else went wrong');
            expect(
                transactionDialogUtils.getTransactionErrorLabel(error),
            ).toBeUndefined();
        });

        it('returns undefined for non-error values', () => {
            expect(
                transactionDialogUtils.getTransactionErrorLabel(undefined),
            ).toBeUndefined();
            expect(
                transactionDialogUtils.getTransactionErrorLabel('underpriced'),
            ).toBeUndefined();
        });
    });

    describe('getErrorClass', () => {
        it('returns the name of an error, never its message', () => {
            const error = new TypeError('secret detail');
            expect(transactionDialogUtils.getErrorClass(error)).toEqual(
                'TypeError',
            );
        });

        it('returns unknown for a value that is not an error', () => {
            expect(transactionDialogUtils.getErrorClass('failure')).toEqual(
                'unknown',
            );
        });
    });

    describe('monitorTransactionError', () => {
        const logErrorSpy = jest.spyOn(monitoringUtils, 'logError');

        afterEach(() => {
            logErrorSpy.mockReset();
        });

        it('reports the error with the eventual error context', () => {
            const error = new Error('test-error');
            const context = { transactionId: 123 };
            transactionDialogUtils.monitorTransactionError(error, context);
            expect(logErrorSpy).toHaveBeenCalledWith(error, { context });
        });

        it('still reports expected wallet errors (kept for investigation, tagged by beforeSend)', () => {
            const error = new Error('User rejected the request');
            transactionDialogUtils.monitorTransactionError(error);
            expect(logErrorSpy).toHaveBeenCalledWith(error, {
                context: undefined,
            });
        });
    });
});
