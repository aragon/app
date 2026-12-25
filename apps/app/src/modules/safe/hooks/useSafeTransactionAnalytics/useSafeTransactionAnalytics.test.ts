import { renderHook } from '@testing-library/react';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { SafeExecutionOutcome } from '../../utils/safeExecutionOutcomeUtils';
import { SafeExecutionResult } from '../../utils/safeTransactionOperationUtils';
import { useSafeTransactionAnalytics } from './useSafeTransactionAnalytics';

describe('useSafeTransactionAnalytics hook', () => {
    const trackSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');

    beforeEach(() => {
        trackSpy.mockImplementation(() => undefined);
    });

    afterEach(() => {
        trackSpy.mockReset();
    });

    const props = { network: 'ethereum-mainnet', actionCount: 2 };
    const privateProps = {
        targetNetwork: 'ethereum-mainnet',
        targetAddress: '0xSafe',
        safeTxHash: '0xSafeTx',
    };

    it('tracks the start, then the success with the props of the start', () => {
        const { result } = renderHook(() => useSafeTransactionAnalytics());

        result.current.start('safe_transaction_create', props, privateProps);
        result.current.succeed('safe_transaction_create');

        expect(trackSpy).toHaveBeenNthCalledWith(
            1,
            'safe_transaction_create_start',
            props,
            privateProps,
        );
        expect(trackSpy).toHaveBeenNthCalledWith(
            2,
            'safe_transaction_create_success',
            props,
            privateProps,
        );
    });

    it('settles an attempt once', () => {
        const { result } = renderHook(() => useSafeTransactionAnalytics());

        result.current.start('safe_transaction_sign', props, privateProps);
        result.current.fail('safe_transaction_sign', {
            errorClass: 'Error',
            step: 'sign',
        });
        result.current.succeed('safe_transaction_sign');
        result.current.fail('safe_transaction_sign', { errorClass: 'Error' });

        expect(trackSpy).toHaveBeenCalledTimes(2);
        expect(trackSpy).toHaveBeenLastCalledWith(
            'safe_transaction_sign_failed',
            { ...props, errorClass: 'Error', step: 'sign' },
            privateProps,
        );
    });

    it('tracks no outcome without an attempt of the same flow', () => {
        const { result } = renderHook(() => useSafeTransactionAnalytics());

        result.current.start('safe_transaction_sign', props, privateProps);
        result.current.succeed('safe_transaction_execute');

        expect(trackSpy).toHaveBeenCalledTimes(1);
        expect(result.current.isPending('safe_transaction_sign')).toBe(true);
        expect(result.current.isPending('safe_transaction_execute')).toBe(
            false,
        );
    });

    it('settles a resumed attempt without tracking a start, adding the private props of the outcome', () => {
        const { result } = renderHook(() => useSafeTransactionAnalytics());

        result.current.resume('safe_transaction_execute', props, privateProps);
        result.current.succeed('safe_transaction_execute', {
            transactionHash: '0xTx',
        });

        expect(trackSpy).toHaveBeenCalledTimes(1);
        expect(trackSpy).toHaveBeenCalledWith(
            'safe_transaction_execute_success',
            props,
            { ...privateProps, transactionHash: '0xTx' },
        );
    });

    it('keeps a pending attempt on resume', () => {
        const { result } = renderHook(() => useSafeTransactionAnalytics());

        result.current.start('safe_transaction_execute', props, privateProps);
        result.current.resume(
            'safe_transaction_execute',
            { network: 'base' },
            {},
        );
        result.current.succeed('safe_transaction_execute');

        expect(trackSpy).toHaveBeenLastCalledWith(
            'safe_transaction_execute_success',
            props,
            privateProps,
        );
    });

    it('fails on a wallet rejection with its status and on any other error with its class', () => {
        const { result } = renderHook(() => useSafeTransactionAnalytics());

        result.current.start('safe_transaction_sign', props, privateProps);
        result.current.failOnError('safe_transaction_sign', new Error(), true, {
            step: 'sign',
        });
        result.current.start('safe_transaction_sign', props, privateProps);
        result.current.failOnError(
            'safe_transaction_sign',
            new TypeError(),
            false,
        );

        expect(trackSpy).toHaveBeenNthCalledWith(
            2,
            'safe_transaction_sign_failed',
            { ...props, step: 'sign', status: 'wallet_rejected' },
            privateProps,
        );
        expect(trackSpy).toHaveBeenNthCalledWith(
            4,
            'safe_transaction_sign_failed',
            { ...props, errorClass: 'TypeError' },
            privateProps,
        );
    });

    describe('settleExecution', () => {
        const hash = `0x${'2'.repeat(64)}` as const;

        it('tracks the success of an executed transaction with its hash', () => {
            const { result } = renderHook(() => useSafeTransactionAnalytics());

            result.current.start(
                'safe_transaction_execute',
                props,
                privateProps,
            );
            result.current.settleExecution({
                result: SafeExecutionResult.EXECUTED,
                hash,
                outcome: SafeExecutionOutcome.EXECUTION_SUCCESS,
            });

            expect(trackSpy).toHaveBeenLastCalledWith(
                'safe_transaction_execute_success',
                props,
                { ...privateProps, transactionHash: hash },
            );
        });

        it('tracks the failure of any other outcome with its status and its hash', () => {
            const { result } = renderHook(() => useSafeTransactionAnalytics());

            result.current.start(
                'safe_transaction_execute',
                props,
                privateProps,
            );
            result.current.settleExecution({
                result: SafeExecutionResult.FAILED,
                hash,
                outcome: SafeExecutionOutcome.OUTER_REVERT,
            });

            expect(trackSpy).toHaveBeenLastCalledWith(
                'safe_transaction_execute_failed',
                { ...props, status: 'outer_revert' },
                { ...privateProps, transactionHash: hash },
            );
        });

        it('leaves the attempt open on an unmatched receipt', () => {
            const { result } = renderHook(() => useSafeTransactionAnalytics());

            result.current.start(
                'safe_transaction_execute',
                props,
                privateProps,
            );
            result.current.settleExecution({
                result: SafeExecutionResult.FAILED,
                hash,
                outcome: SafeExecutionOutcome.UNMATCHED,
            });

            expect(trackSpy).toHaveBeenCalledTimes(1);
            expect(result.current.isPending('safe_transaction_execute')).toBe(
                true,
            );
        });
    });

    it('begins a new attempt on every start', () => {
        const { result } = renderHook(() => useSafeTransactionAnalytics());

        result.current.start('safe_transaction_create', props, privateProps);
        result.current.fail('safe_transaction_create', { errorClass: 'Error' });
        result.current.start('safe_transaction_create', props, privateProps);
        result.current.succeed('safe_transaction_create');

        expect(trackSpy).toHaveBeenLastCalledWith(
            'safe_transaction_create_success',
            props,
            privateProps,
        );
        expect(trackSpy).toHaveBeenCalledTimes(4);
    });
});
