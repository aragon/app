import {
    AddressNetworkProvider,
    AddressResolutionProvider,
    addressEntryKey,
} from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import * as useDaoProposalsCount from '@/modules/governance/hooks/useDaoProposalsCount';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { generateDao } from '@/shared/testUtils';
import { DashboardDefaultHeader } from './dashboardDefaultHeader';

describe('<DashboardDefaultHeader /> component', () => {
    const useDaoProposalsCountSpy = jest.spyOn(
        useDaoProposalsCount,
        'useDaoProposalsCount',
    );

    beforeEach(() => {
        useDaoProposalsCountSpy.mockReturnValue('3');
    });

    afterEach(() => {
        useDaoProposalsCountSpy.mockReset();
    });

    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';

    it('shows the DAO as an address widget that opens its popover, named by your name before its own', () => {
        const dao = generateDao({ address, name: 'Its own name' });
        const chainId = networkDefinitions[dao.network].id;
        const entries = new Map([
            [
                addressEntryKey(address, chainId),
                [{ label: 'Ops DAO', source: 'workspace' as const }],
            ],
        ]);
        render(
            <AddressResolutionProvider entries={entries}>
                <AddressNetworkProvider chainId={chainId}>
                    <DashboardDefaultHeader dao={dao} />
                </AddressNetworkProvider>
            </AddressResolutionProvider>,
        );

        const title = screen.getByRole('heading', { level: 1 });
        expect(title).toHaveTextContent('Ops DAO');
        expect(title.querySelector('[data-address-trigger]')).not.toBeNull();
    });
});
