import { SafeExecutionResult } from '../../hooks/useSafeTransactionExecution';
import { SafeExecutionOutcome } from '../safeExecutionOutcomeUtils';
import { safeAnalyticsUtils } from './safeAnalyticsUtils';

describe('safeAnalytics utils', () => {
    describe('getExecutionStatus', () => {
        const hash = `0x${'2'.repeat(64)}` as const;

        it.each([
            {
                result: {
                    result: SafeExecutionResult.FAILED,
                    hash,
                    outcome: SafeExecutionOutcome.OUTER_REVERT,
                },
                status: 'outer_revert',
            },
            {
                result: {
                    result: SafeExecutionResult.EFFECT_MISSING,
                    hash,
                    outcome: SafeExecutionOutcome.EXECUTION_SUCCESS,
                },
                status: 'effect_missing',
            },
            {
                result: { result: SafeExecutionResult.AUTHORITY_CHANGED },
                status: 'authority_changed',
            },
        ] as const)('returns $status', ({ result, status }) => {
            expect(safeAnalyticsUtils.getExecutionStatus(result)).toEqual(
                status,
            );
        });
    });

    describe('getSimulationStatus', () => {
        const calls = [
            { to: '0xAbC', data: '0x12' as const, value: '1' },
            { to: '0xdef', data: '0x' as const, value: BigInt(0) },
        ];

        it('returns the result of a simulation of the same calls, whatever the casing and value type', () => {
            const simulated = [
                { to: '0xabc', data: '0x12' as const, value: BigInt(1) },
                { to: '0xDEF', data: '0x' as const, value: '0' },
            ];

            expect(
                safeAnalyticsUtils.getSimulationStatus(
                    { actions: simulated, status: 'failed' },
                    calls,
                ),
            ).toEqual('failed');
        });

        it.each([
            { case: 'no simulation', simulation: undefined },
            {
                case: 'a call changed since',
                simulation: {
                    actions: [calls[0], { ...calls[1], value: '5' }],
                    status: 'success' as const,
                },
            },
            {
                case: 'a call added since',
                simulation: {
                    actions: [calls[0]],
                    status: 'success' as const,
                },
            },
            {
                case: 'the calls reordered since',
                simulation: {
                    actions: [calls[1], calls[0]],
                    status: 'success' as const,
                },
            },
        ])('returns not_run for $case', ({ simulation }) => {
            expect(
                safeAnalyticsUtils.getSimulationStatus(simulation, calls),
            ).toEqual('not_run');
        });
    });
});
