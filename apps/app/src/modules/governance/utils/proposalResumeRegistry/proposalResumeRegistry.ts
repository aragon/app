import type { DaoRoute } from '@/shared/hooks/useDaoRoute';
import type { IPublishProposalDialogParams } from '../../dialogs/publishProposalDialog';

/**
 * What a publish dialog needs to be reopened as it was opened.
 */
export interface IProposalResumeEntry {
    /**
     * Parameters of the publish dialog.
     */
    params: IPublishProposalDialogParams;
    /**
     * Route the dialog was opened on, which it is reopened on: its success link and its indexing fallback, built on
     * that route, then lead to the same place whichever page the reader resumes from.
     */
    route: DaoRoute;
}

/**
 * Session-scoped registry mapping a proposal's `intentId` to what is needed to reopen its publish dialog. Populated
 * when a publish dialog is opened, read by the duplicate-proposal warning so it can offer "Return to transaction" —
 * reopening the in-flight proposal's dialog (which then resumes from the pending-transaction manager) instead of
 * forcing a duplicate.
 *
 * In-memory only: the entry is a rebuilt dialog input, not persisted, so "Return" is available for the
 * lifetime of the tab. After a reload the warning degrades to informational details + a transaction link.
 */
class ProposalResumeRegistry {
    private entries = new Map<string, IProposalResumeEntry>();

    set = (intentId: string, entry: IProposalResumeEntry): void => {
        this.entries.set(intentId, entry);
    };

    get = (intentId: string): IProposalResumeEntry | undefined =>
        this.entries.get(intentId);
}

export const proposalResumeRegistry = new ProposalResumeRegistry();
