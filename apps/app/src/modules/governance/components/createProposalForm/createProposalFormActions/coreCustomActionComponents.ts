import type { ProposalActionComponent } from '@aragon/gov-ui-kit';
import { ProposalActionType } from '@/modules/governance/api/governanceService';
import { transferActionUtils } from '@/modules/governance/utils/transferActionUtils';
import type { IProposalActionData } from '../createProposalFormDefinitions';
import { TransferAssetAction } from './proposalActions/transferAssetAction';

/**
 * Action components available to every account of the action composer, keyed by
 * action type. The account the actions are composed for adds its own.
 */
export const coreCustomActionComponents: Record<
    string,
    ProposalActionComponent<IProposalActionData>
> = {
    [ProposalActionType.TRANSFER]: TransferAssetAction,
    [transferActionUtils.lockedTransferType]: TransferAssetAction,
};
