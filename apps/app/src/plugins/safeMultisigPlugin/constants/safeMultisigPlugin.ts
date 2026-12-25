import type { ProposalVotingTab } from '@aragon/gov-ui-kit';
import { PluginInterfaceType } from '@/shared/api/daoService';
import type { IPlugin } from '@/shared/utils/pluginRegistryUtils';

/**
 * The single Safe identity. The backend reports every DAO-associated Safe as one canonical
 * `safe` plugin record, so the same registry id serves a Safe wherever it appears: as a DAO body,
 * as an SPP stage body, or as both at once.
 *
 * A Safe is not installed through a plugin repository, so it is registered for its slots only and
 * resolves no repository address.
 */
export const safePlugin: IPlugin = {
    id: PluginInterfaceType.SAFE,
    name: 'Safe',
};

/**
 * How far back into a Safe's executed transactions to look for a settled report.
 *
 * A page rather than an unbounded scan: the target report is almost always among the most recent
 * executions, and the read is metered. Deep enough to survive a busy treasury executing unrelated
 * transactions after the report, shallow enough to stay one request.
 */
export const settledHistoryPageSize = 40;

/**
 * How many history pages the settled-report scan will walk before giving up.
 *
 * This is the scan's only bound, so it is load-bearing rather than pathological: there is no date
 * floor to stop earlier, because a report can execute before its stage opened. At the page size
 * above it covers the most recent 400 executed transactions; past that the scan reports that it ran
 * out rather than that the report does not exist.
 */
export const settledHistoryMaxPages = 10;

/**
 * Plugin id a generic (non-Safe) external stage body resolves to. A Safe on a chain the Safe
 * transaction service covers resolves to the canonical Safe identity instead; Safes on other
 * chains stay on this fallback, which has no Safe-specific reads.
 */
export const externalPluginId = 'external';

/**
 * Tabs a Safe body hides. A Safe builds its Votes tab from live Safe confirmations rather than an
 * indexed sub-proposal, so unlike the generic external body it hides nothing. Registered as a slot
 * function so the shared process chrome never needs to know a Safe exists.
 */
export const safeBodyHiddenTabs: ProposalVotingTab[] = [];
