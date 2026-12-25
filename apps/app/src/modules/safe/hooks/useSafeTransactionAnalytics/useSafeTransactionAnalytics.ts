'use client';

import { useCallback, useMemo, useRef } from 'react';
import { transactionDialogUtils } from '@/shared/components/transactionDialog/transactionDialogUtils';
import type { IAnalyticsPrivateProps } from '@/shared/utils/analyticsUtils';
import {
    type PlausibleAnalyticsEventName,
    type PlausibleAnalyticsProps,
    plausibleAnalyticsUtils,
} from '@/shared/utils/plausibleAnalyticsUtils';
import { safeAnalyticsUtils } from '../../utils/safeAnalyticsUtils';
import { SafeExecutionOutcome } from '../../utils/safeExecutionOutcomeUtils';
import {
    type ISafeExecutionOutcomeReport,
    SafeExecutionResult,
} from '../../utils/safeTransactionOperationUtils';

/**
 * What an attempt does with a Safe transaction: create it, sign it or execute it.
 */
export type SafeTransactionAnalyticsFlow =
    | 'safe_transaction_create'
    | 'safe_transaction_sign'
    | 'safe_transaction_execute';

/**
 * Part of a signing attempt a failure happened in: the checks against fresh Safe state, the signature in the wallet,
 * or its submission to the Safe transaction service.
 */
export type SafeTransactionAnalyticsStep = 'check' | 'sign' | 'submit';

export interface ISafeTransactionAnalyticsFailure {
    /**
     * Class of the error, see `transactionDialogUtils.getErrorClass`.
     */
    errorClass?: string;
    /**
     * Part of the attempt the failure happened in.
     */
    step?: SafeTransactionAnalyticsStep;
    /**
     * Outcome that ended the attempt: `wallet_rejected` for a request rejected in the wallet, otherwise one reached
     * without an error.
     */
    status?: string;
}

interface ISafeTransactionAnalyticsAttempt {
    props: PlausibleAnalyticsProps;
    privateProps: IAnalyticsPrivateProps;
    isSettled: boolean;
}

/**
 * Tracks the attempts of a dialog on a Safe transaction: a start, then at most one success or failure per attempt,
 * with the props of its start. A new start begins a new attempt.
 */
export const useSafeTransactionAnalytics = () => {
    const attemptsRef = useRef<
        Partial<
            Record<
                SafeTransactionAnalyticsFlow,
                ISafeTransactionAnalyticsAttempt
            >
        >
    >({});

    const begin = useCallback(
        (
            flow: SafeTransactionAnalyticsFlow,
            props: PlausibleAnalyticsProps,
            privateProps: IAnalyticsPrivateProps,
        ) => {
            attemptsRef.current[flow] = {
                props,
                privateProps,
                isSettled: false,
            };
        },
        [],
    );

    /**
     * Whether an attempt of the flow is waiting for its outcome.
     */
    const isPending = useCallback(
        (flow: SafeTransactionAnalyticsFlow): boolean => {
            const attempt = attemptsRef.current[flow];

            return attempt != null && !attempt.isSettled;
        },
        [],
    );

    /**
     * Begins an attempt without tracking its start, unless one is already pending: to settle an attempt started
     * before the dialog was opened.
     */
    const resume = useCallback(
        (
            flow: SafeTransactionAnalyticsFlow,
            props: PlausibleAnalyticsProps,
            privateProps: IAnalyticsPrivateProps,
        ) => {
            if (!isPending(flow)) {
                begin(flow, props, privateProps);
            }
        },
        [begin, isPending],
    );

    const start = useCallback(
        (
            flow: SafeTransactionAnalyticsFlow,
            props: PlausibleAnalyticsProps,
            privateProps: IAnalyticsPrivateProps,
        ) => {
            begin(flow, props, privateProps);
            plausibleAnalyticsUtils.track(`${flow}_start`, props, privateProps);
        },
        [begin],
    );

    const settle = useCallback(
        (
            eventName: PlausibleAnalyticsEventName,
            flow: SafeTransactionAnalyticsFlow,
            props?: PlausibleAnalyticsProps,
            privateProps?: IAnalyticsPrivateProps,
        ) => {
            const attempt = attemptsRef.current[flow];

            if (attempt == null || attempt.isSettled) {
                return;
            }

            attempt.isSettled = true;
            plausibleAnalyticsUtils.track(
                eventName,
                { ...attempt.props, ...props },
                { ...attempt.privateProps, ...privateProps },
            );
        },
        [],
    );

    const succeed = useCallback(
        (
            flow: SafeTransactionAnalyticsFlow,
            privateProps?: IAnalyticsPrivateProps,
        ) => settle(`${flow}_success`, flow, undefined, privateProps),
        [settle],
    );

    const fail = useCallback(
        (
            flow: SafeTransactionAnalyticsFlow,
            failure: ISafeTransactionAnalyticsFailure,
            privateProps?: IAnalyticsPrivateProps,
        ) => settle(`${flow}_failed`, flow, { ...failure }, privateProps),
        [settle],
    );

    /**
     * Fails an attempt on an error: a request rejected in the wallet as `wallet_rejected`, any other error by its
     * class.
     */
    const failOnError = useCallback(
        (
            flow: SafeTransactionAnalyticsFlow,
            error: unknown,
            isWalletRejection: boolean,
            failure?: Pick<ISafeTransactionAnalyticsFailure, 'step'>,
        ) =>
            fail(flow, {
                ...failure,
                ...(isWalletRejection
                    ? { status: 'wallet_rejected' }
                    : {
                          errorClass:
                              transactionDialogUtils.getErrorClass(error),
                      }),
            }),
        [fail],
    );

    /**
     * Settles the execution attempt on its outcome, with the onchain transaction hash when there is one. An unmatched
     * receipt leaves the attempt open.
     */
    const settleExecution = useCallback(
        (result: ISafeExecutionOutcomeReport) => {
            if (
                result.result === SafeExecutionResult.FAILED &&
                result.outcome === SafeExecutionOutcome.UNMATCHED
            ) {
                return;
            }

            const outcomePrivateProps =
                'hash' in result
                    ? plausibleAnalyticsUtils.getPrivateProps({
                          transactionHash: result.hash,
                      })
                    : undefined;

            if (result.result === SafeExecutionResult.EXECUTED) {
                succeed('safe_transaction_execute', outcomePrivateProps);
                return;
            }

            fail(
                'safe_transaction_execute',
                { status: safeAnalyticsUtils.getExecutionStatus(result) },
                outcomePrivateProps,
            );
        },
        [fail, succeed],
    );

    return useMemo(
        () => ({
            start,
            resume,
            succeed,
            fail,
            failOnError,
            settleExecution,
            isPending,
        }),
        [start, resume, succeed, fail, failOnError, settleExecution, isPending],
    );
};
