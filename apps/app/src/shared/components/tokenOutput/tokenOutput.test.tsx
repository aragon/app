import { addressUtils, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { zeroAddress } from 'viem';
import { Network } from '@/shared/api/daoService';
import { type ITokenOutputProps, TokenOutput } from './tokenOutput';

describe('<TokenOutput /> component', () => {
    const createTestComponent = (props?: Partial<ITokenOutputProps>) => (
        <GukModulesProvider>
            <TokenOutput address={zeroAddress} {...props} />
        </GukModulesProvider>
    );

    it('shows the native token by its symbol and "Native token", with no address and no popover', () => {
        render(createTestComponent({ symbol: 'ETH' }));

        expect(screen.getByText('ETH')).toBeInTheDocument();
        expect(screen.getByText(/tokenOutput.nativeToken/)).toBeInTheDocument();
        expect(
            screen.queryByText(addressUtils.truncateAddress(zeroAddress)),
        ).not.toBeInTheDocument();
        expect(document.querySelector('[data-address-trigger]')).toBeNull();
    });

    it("takes the network's currency symbol for the native token with no symbol", () => {
        render(createTestComponent({ network: Network.ETHEREUM_SEPOLIA }));

        expect(screen.getByText('ETH')).toBeInTheDocument();
    });

    it('shows any other token through the address widget, its symbol as name', () => {
        render(
            createTestComponent({
                address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
                symbol: 'DAI',
            }),
        );

        expect(screen.getByText('DAI')).toBeInTheDocument();
        expect(document.querySelector('[data-address-trigger]')).not.toBeNull();
    });

    it('says the symbol comes from the token metadata, in the popover', async () => {
        render(
            createTestComponent({
                address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
                symbol: 'DAI',
            }),
        );

        await userEvent.hover(screen.getByText('DAI'));
        const popover = await screen.findByRole('tooltip');
        expect(
            within(popover).getByText('from token metadata'),
        ).toBeInTheDocument();
    });
});
