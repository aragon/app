import { Network } from '@/shared/api/daoService';
import {
    type IWorkspaceCoverage,
    WorkspaceCoverageSource,
    WorkspaceCoverageStatus,
} from '../../api/workspaceQueryService';
import { workspaceCoverageUtils } from './workspaceCoverageUtils';

describe('workspaceCoverage utils', () => {
    const account = {
        network: Network.ETHEREUM_SEPOLIA,
        address: '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
    };

    const buildCoverage = (
        coverage?: Partial<IWorkspaceCoverage>,
    ): IWorkspaceCoverage => ({
        account,
        resource: 'transactions',
        source: WorkspaceCoverageSource.SAFE,
        status: WorkspaceCoverageStatus.AVAILABLE,
        ...coverage,
    });

    describe('getUnreadableAccounts', () => {
        it('returns only the unavailable entries from mixed coverage', () => {
            const unavailable = buildCoverage({
                status: WorkspaceCoverageStatus.UNAVAILABLE,
            });
            const coverage = [
                buildCoverage({ status: WorkspaceCoverageStatus.AVAILABLE }),
                unavailable,
                buildCoverage({ status: WorkspaceCoverageStatus.UNVERIFIED }),
                buildCoverage({ status: WorkspaceCoverageStatus.PARTIAL }),
            ];
            expect(
                workspaceCoverageUtils.getUnreadableAccounts(coverage),
            ).toEqual([unavailable]);
        });

        it('returns an empty list for coverage holding no unavailable entry', () => {
            const coverage = [
                buildCoverage({ status: WorkspaceCoverageStatus.UNVERIFIED }),
            ];
            expect(
                workspaceCoverageUtils.getUnreadableAccounts(coverage),
            ).toEqual([]);
        });

        it('returns an empty list for undefined coverage', () => {
            expect(
                workspaceCoverageUtils.getUnreadableAccounts(undefined),
            ).toEqual([]);
        });
    });

    describe('hasUnreadableAccounts', () => {
        it('reports nothing unreadable for an unverified entry', () => {
            const coverage = [
                buildCoverage({ status: WorkspaceCoverageStatus.UNVERIFIED }),
            ];
            expect(workspaceCoverageUtils.hasUnreadableAccounts(coverage)).toBe(
                false,
            );
        });

        it('reports nothing unreadable for a partial entry', () => {
            const coverage = [
                buildCoverage({ status: WorkspaceCoverageStatus.PARTIAL }),
            ];
            expect(workspaceCoverageUtils.hasUnreadableAccounts(coverage)).toBe(
                false,
            );
        });

        it('reports nothing unreadable for an unsupported entry', () => {
            const coverage = [
                buildCoverage({ status: WorkspaceCoverageStatus.UNSUPPORTED }),
            ];
            expect(workspaceCoverageUtils.hasUnreadableAccounts(coverage)).toBe(
                false,
            );
        });

        it('reports an unreadable account for an unavailable entry', () => {
            const coverage = [
                buildCoverage({ status: WorkspaceCoverageStatus.AVAILABLE }),
                buildCoverage({ status: WorkspaceCoverageStatus.UNAVAILABLE }),
            ];
            expect(workspaceCoverageUtils.hasUnreadableAccounts(coverage)).toBe(
                true,
            );
        });

        it('reports nothing unreadable for a stale entry', () => {
            const coverage = [
                buildCoverage({
                    status: WorkspaceCoverageStatus.AVAILABLE,
                    stale: true,
                }),
            ];
            expect(workspaceCoverageUtils.hasUnreadableAccounts(coverage)).toBe(
                false,
            );
        });

        it('ignores whether the account was reached through a process', () => {
            const coverage = [
                buildCoverage({
                    status: WorkspaceCoverageStatus.UNVERIFIED,
                    via: account,
                }),
            ];
            expect(workspaceCoverageUtils.hasUnreadableAccounts(coverage)).toBe(
                false,
            );
        });

        it('reports nothing unreadable for undefined coverage', () => {
            expect(
                workspaceCoverageUtils.hasUnreadableAccounts(undefined),
            ).toBe(false);
        });
    });

    describe('hasIncompleteCount', () => {
        it('reports a complete count for an unverified entry', () => {
            const coverage = [
                buildCoverage({ status: WorkspaceCoverageStatus.UNVERIFIED }),
            ];
            expect(workspaceCoverageUtils.hasIncompleteCount(coverage)).toBe(
                false,
            );
        });

        it('reports an incomplete count for a partial entry', () => {
            const coverage = [
                buildCoverage({ status: WorkspaceCoverageStatus.PARTIAL }),
            ];
            expect(workspaceCoverageUtils.hasIncompleteCount(coverage)).toBe(
                true,
            );
        });

        it('reports an incomplete count for an unavailable entry', () => {
            const coverage = [
                buildCoverage({ status: WorkspaceCoverageStatus.UNAVAILABLE }),
            ];
            expect(workspaceCoverageUtils.hasIncompleteCount(coverage)).toBe(
                true,
            );
        });

        it('reports a complete count for an available entry', () => {
            const coverage = [
                buildCoverage({ status: WorkspaceCoverageStatus.AVAILABLE }),
            ];
            expect(workspaceCoverageUtils.hasIncompleteCount(coverage)).toBe(
                false,
            );
        });

        // An unsupported source holds no rows to count, so the count is not a lower bound of anything.
        it('reports a complete count for an unsupported entry', () => {
            const coverage = [
                buildCoverage({ status: WorkspaceCoverageStatus.UNSUPPORTED }),
            ];
            expect(workspaceCoverageUtils.hasIncompleteCount(coverage)).toBe(
                false,
            );
        });

        it('reports a complete count for undefined coverage', () => {
            expect(workspaceCoverageUtils.hasIncompleteCount(undefined)).toBe(
                false,
            );
        });
    });

    describe('hasKnownTotals', () => {
        it('knows the totals of an available response, empty or not', () => {
            const coverage = [buildCoverage()];
            expect(workspaceCoverageUtils.hasKnownTotals(coverage, 0)).toBe(
                true,
            );
            expect(workspaceCoverageUtils.hasKnownTotals(coverage, 3)).toBe(
                true,
            );
        });

        it('does not know the totals before the response is read', () => {
            expect(workspaceCoverageUtils.hasKnownTotals(undefined, 3)).toBe(
                false,
            );
            expect(
                workspaceCoverageUtils.hasKnownTotals([buildCoverage()]),
            ).toBe(false);
        });

        it('does not know the totals while an account could not be read', () => {
            const coverage = [
                buildCoverage(),
                buildCoverage({ status: WorkspaceCoverageStatus.UNAVAILABLE }),
            ];
            expect(workspaceCoverageUtils.hasKnownTotals(coverage, 3)).toBe(
                false,
            );
        });

        // The index answers nothing for an address it does not hold, so an empty answer is no zero.
        it('does not know the totals of an empty response with an unverified account', () => {
            const coverage = [
                buildCoverage({ status: WorkspaceCoverageStatus.UNVERIFIED }),
            ];
            expect(workspaceCoverageUtils.hasKnownTotals(coverage, 0)).toBe(
                false,
            );
        });

        it('knows the totals of the rows an unverified account returned', () => {
            const coverage = [
                buildCoverage({ status: WorkspaceCoverageStatus.UNVERIFIED }),
            ];
            expect(workspaceCoverageUtils.hasKnownTotals(coverage, 2)).toBe(
                true,
            );
        });
    });
});
