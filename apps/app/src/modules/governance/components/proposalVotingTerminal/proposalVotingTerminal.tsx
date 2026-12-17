import {
    type IDefinitionSetting,
    ProposalStatus,
    ProposalVoting,
    useResolveAddressText,
} from '@aragon/gov-ui-kit';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { SettingsSlotId } from '@/modules/settings/constants/moduleSlots';
import type { IUseGovernanceSettingsParams } from '@/modules/settings/types';
import { PluginSingleComponent } from '@/shared/components/pluginSingleComponent';
import { useDaoPluginInfo } from '@/shared/hooks/useDaoPluginInfo';
import { useSlotSingleFunction } from '@/shared/hooks/useSlotSingleFunction';
import { daoUtils } from '@/shared/utils/daoUtils';
import type { IProposal } from '../../api/governanceService';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import { VoteList } from '../voteList';

export interface IProposalVotingTerminalProps {
    /**
     * Proposal to display the voting terminal for.
     */
    proposal: IProposal;
    /**
     * Status of the proposal.
     */
    status: ProposalStatus;
    /**
     * ID of the DAO for this proposal.
     */
    daoId: string;
}

const votesPerPage = 6;

export const ProposalVotingTerminal: React.FC<IProposalVotingTerminalProps> = (
    props,
) => {
    const { proposal, status, daoId } = props;

    const { address } = useWalletAccount();
    const { network } = daoUtils.parseDaoId(daoId);
    // The plugin is called by its address: the address book or ENS name, else the short address.
    const pluginName = useResolveAddressText(proposal.pluginAddress);
    const voteListParams = {
        queryParams: {
            proposalId: proposal.id,
            pluginAddress: proposal.pluginAddress,
            pageSize: votesPerPage,
            highlightUser: address,
            network,
        },
    };

    const pluginSettings = useSlotSingleFunction<
        IUseGovernanceSettingsParams,
        IDefinitionSetting[]
    >({
        params: {
            daoId,
            settings: proposal.settings,
            pluginAddress: proposal.pluginAddress,
        },
        slotId: SettingsSlotId.SETTINGS_GOVERNANCE_SETTINGS_HOOK,
        pluginId: proposal.pluginInterfaceType,
    });

    const proposalSettings = useDaoPluginInfo({
        daoId,
        address: proposal.pluginAddress,
        settings: pluginSettings,
    });

    return (
        <ProposalVoting.Container
            endDate={proposal.endDate * 1000}
            name={pluginName}
            status={status}
        >
            <ProposalVoting.BodyContent status={status}>
                <PluginSingleComponent
                    pluginId={proposal.pluginInterfaceType}
                    proposal={proposal}
                    slotId={
                        GovernanceSlotId.GOVERNANCE_PROPOSAL_VOTING_BREAKDOWN
                    }
                >
                    {status === ProposalStatus.ACTIVE && (
                        <div className="pt-section--24-32">
                            <PluginSingleComponent
                                daoId={daoId}
                                pluginId={proposal.pluginInterfaceType}
                                proposal={proposal}
                                slotId={GovernanceSlotId.GOVERNANCE_SUBMIT_VOTE}
                            />
                        </div>
                    )}
                </PluginSingleComponent>
                <ProposalVoting.Votes>
                    <VoteList
                        daoId={daoId}
                        initialParams={voteListParams}
                        pluginAddress={proposal.pluginAddress}
                    />
                </ProposalVoting.Votes>
                <ProposalVoting.Details settings={proposalSettings} />
            </ProposalVoting.BodyContent>
        </ProposalVoting.Container>
    );
};
