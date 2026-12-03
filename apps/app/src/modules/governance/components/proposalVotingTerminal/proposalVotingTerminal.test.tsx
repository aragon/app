import {
    AddressResolutionProvider,
    addressEntryKey,
    ProposalStatus,
} from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as wagmi from 'wagmi';
import { SettingsSlotId } from '@/modules/settings/constants/moduleSlots';
import { PluginInterfaceType } from '@/shared/api/daoService';
import * as useDaoPluginInfo from '@/shared/hooks/useDaoPluginInfo';
import * as useSlotSingleFunction from '@/shared/hooks/useSlotSingleFunction';
import { generatePluginSettings } from '@/shared/testUtils';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import { generateProposal } from '../../testUtils';
import {
    type IProposalVotingTerminalProps,
    ProposalVotingTerminal,
} from './proposalVotingTerminal';

jest.mock('@/shared/components/pluginSingleComponent', () => ({
    PluginSingleComponent: (props: { slotId: string; pluginId: string }) => (
        <div
            data-pluginid={props.pluginId}
            data-slotid={props.slotId}
            data-testid="plugin-component-mock"
        />
    ),
}));

jest.mock('../voteList', () => ({
    VoteList: () => <div data-testid="vote-list-mock" />,
}));

describe('<ProposalVotingTerminal /> component', () => {
    const useSlotSingleFunctionSpy = jest.spyOn(
        useSlotSingleFunction,
        'useSlotSingleFunction',
    );
    const useConnectionSpy = jest.spyOn(wagmi, 'useConnection');
    const useDaoPluginInfoSpy = jest.spyOn(
        useDaoPluginInfo,
        'useDaoPluginInfo',
    );

    beforeEach(() => {
        useConnectionSpy.mockReturnValue({} as wagmi.UseConnectionReturnType);
        useDaoPluginInfoSpy.mockReturnValue([]);
    });

    afterEach(() => {
        useConnectionSpy.mockReset();
        useSlotSingleFunctionSpy.mockReset();
        useDaoPluginInfoSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IProposalVotingTerminalProps>,
    ) => {
        const completeProps: IProposalVotingTerminalProps = {
            proposal: generateProposal(),
            daoId: 'test-id',
            status: ProposalStatus.PENDING,
            ...props,
        };

        return <ProposalVotingTerminal {...completeProps} />;
    };

    it('renders the plugin-specific proposal breakdown component', () => {
        const proposal = generateProposal({
            pluginInterfaceType: PluginInterfaceType.MULTISIG,
        });
        render(createTestComponent({ proposal }));
        const pluginComponent = screen.getAllByTestId('plugin-component-mock');
        expect(pluginComponent[0]).toBeInTheDocument();
        expect(pluginComponent[0].dataset.slotid).toEqual(
            GovernanceSlotId.GOVERNANCE_PROPOSAL_VOTING_BREAKDOWN,
        );
        expect(pluginComponent[0].dataset.pluginid).toEqual(
            proposal.pluginInterfaceType,
        );
    });

    it('renders the list of votes when proposal status is not pending or unreached', async () => {
        render(createTestComponent({ status: ProposalStatus.ACTIVE }));
        await userEvent.click(screen.getByRole('tab', { name: 'Votes' }));
        expect(screen.getByTestId('vote-list-mock')).toBeInTheDocument();
    });

    it('renders the plugin info and proposal settings', () => {
        const daoId = 'test-id';
        const settings = generatePluginSettings();
        const parsedSettings = {
            term: 'plugin-term',
            definition: 'plugin-value',
        };
        const proposal = generateProposal({
            settings,
            pluginInterfaceType: PluginInterfaceType.UNKNOWN,
        });

        useSlotSingleFunctionSpy.mockReturnValue([parsedSettings]);
        useDaoPluginInfoSpy.mockImplementation((params) => params.settings!);

        render(createTestComponent({ daoId, proposal }));
        expect(useDaoPluginInfoSpy).toHaveBeenCalled();
        const expectedParams = {
            daoId,
            settings: proposal.settings,
            pluginAddress: proposal.pluginAddress,
        };
        expect(useSlotSingleFunctionSpy).toHaveBeenCalledWith({
            params: expectedParams,
            pluginId: proposal.pluginInterfaceType,
            slotId: SettingsSlotId.SETTINGS_GOVERNANCE_SETTINGS_HOOK,
        });
        expect(screen.getByText(parsedSettings.term)).toBeInTheDocument();
        expect(screen.getByText(parsedSettings.definition)).toBeInTheDocument();
    });

    it('names the plugin from the address book', () => {
        const proposal = generateProposal({
            pluginAddress: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        });
        const entries = new Map([
            [
                addressEntryKey(proposal.pluginAddress, 0),
                [{ label: 'Core voting', source: 'workspace' as const }],
            ],
        ]);
        useSlotSingleFunctionSpy.mockReturnValue([]);

        render(
            <AddressResolutionProvider entries={entries}>
                {createTestComponent({ proposal })}
            </AddressResolutionProvider>,
        );

        expect(screen.getByText('Core voting')).toBeInTheDocument();
    });
});
