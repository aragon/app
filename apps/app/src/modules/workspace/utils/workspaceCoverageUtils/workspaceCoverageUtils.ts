import {
    type IWorkspaceCoverage,
    WorkspaceCoverageStatus,
} from '../../api/workspaceQueryService';

class WorkspaceCoverageUtils {
    /**
     * The coverage entries whose source could not be read right now. Answers "which accounts could not be read";
     * callers that only need "is anything unreadable" use `hasUnreadableAccounts`.
     *
     * Only `unavailable` is a read failure. `unverified` is the permanent state of every Safe account (and of any
     * non-indexed address), so counting it would warn forever. `partial` does not mean a read failed either, and
     * `unsupported` is deliberately excluded too: an unsupported source holds no rows to begin with, so nothing is
     * missing from the list the caller is warning about.
     */
    getUnreadableAccounts = (
        coverage?: IWorkspaceCoverage[],
    ): IWorkspaceCoverage[] =>
        coverage?.filter(
            (item) => item.status === WorkspaceCoverageStatus.UNAVAILABLE,
        ) ?? [];

    /**
     * Whether the source of at least one account could not be read right now, i.e. the list is missing rows it
     * should have. Drives the "this list is incomplete" warning. See `getUnreadableAccounts` for what counts as
     * unreadable.
     */
    hasUnreadableAccounts = (coverage?: IWorkspaceCoverage[]): boolean =>
        this.getUnreadableAccounts(coverage).length > 0;

    /**
     * Whether a count built from the coverage is only a lower bound. Drives the `N+` display.
     *
     * `unavailable` accounts are missing from the count, and `partial` means the source holds more than was read,
     * so both make the count a lower bound. `unverified` does not: it says the history is not guaranteed complete,
     * not that something was left unread. Nor does `unsupported`, for the reason above — a source that holds no
     * rows cannot be keeping any out of the count.
     */
    hasIncompleteCount = (coverage?: IWorkspaceCoverage[]): boolean =>
        coverage?.some(
            (item) =>
                item.status === WorkspaceCoverageStatus.UNAVAILABLE ||
                item.status === WorkspaceCoverageStatus.PARTIAL,
        ) ?? false;

    /**
     * Whether the totals of a response (e.g. the value of the assets) can be stated, so that an unknown total is
     * never shown as a zero. Not before the response is read, nor while an account could not be read, nor when the
     * response holds no row and an account is `unverified`: the index answers nothing for an address it does not hold
     * (a Safe it does not index), whether or not that address holds anything.
     */
    hasKnownTotals = (
        coverage?: IWorkspaceCoverage[],
        totalRecords?: number,
    ): boolean => {
        if (
            coverage == null ||
            totalRecords == null ||
            this.hasUnreadableAccounts(coverage)
        ) {
            return false;
        }

        return (
            totalRecords > 0 ||
            coverage.every(
                (item) => item.status !== WorkspaceCoverageStatus.UNVERIFIED,
            )
        );
    };
}

export const workspaceCoverageUtils = new WorkspaceCoverageUtils();
