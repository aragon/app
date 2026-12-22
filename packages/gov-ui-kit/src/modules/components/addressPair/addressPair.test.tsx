import { render, screen } from '@testing-library/react';
import { polygon } from 'viem/chains';
import { GukModulesProvider } from '../gukModulesProvider';
import { AddressPair, type IAddressPairProps } from './addressPair';

describe('<AddressPair /> component', () => {
    const from = { address: '0x1D03D98c0aac1f83860cec5156116FE68725642E' };
    const to = { address: '0x028F5Ca0b3A3A14e44AB8af660B53D1e428457e7' };

    const createTestComponent = (props?: Partial<IAddressPairProps>) => {
        const completeProps: IAddressPairProps = { from, to, ...props };

        return (
            <GukModulesProvider>
                <AddressPair {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('captions the addresses "From" and "To" by default', () => {
        render(createTestComponent());

        expect(screen.getByText('From')).toBeInTheDocument();
        expect(screen.getByText('To')).toBeInTheDocument();
    });

    it('renders the given captions', () => {
        render(createTestComponent({ fromLabel: 'Removed', toLabel: 'Added' }));

        expect(screen.getByText('Removed')).toBeInTheDocument();
        expect(screen.getByText('Added')).toBeInTheDocument();
        expect(screen.queryByText('From')).not.toBeInTheDocument();
    });

    it('links both addresses to the block explorer of the given chain', () => {
        render(createTestComponent({ chainId: polygon.id }));

        const links = screen.getAllByRole('link');
        expect(links[0]).toHaveAttribute('href', `https://polygonscan.com/address/${from.address}`);
        expect(links[1]).toHaveAttribute('href', `https://polygonscan.com/address/${to.address}`);
    });

    it('links to the Ethereum mainnet block explorer when no chain is given', () => {
        render(createTestComponent());

        expect(screen.getAllByRole('link')[0]).toHaveAttribute('href', `https://etherscan.io/address/${from.address}`);
    });
});
