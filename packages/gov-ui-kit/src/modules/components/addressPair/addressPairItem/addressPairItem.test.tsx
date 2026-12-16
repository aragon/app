import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { AddressResolutionProvider, addressEntryKey } from '../../../../core';
import { GukModulesProvider } from '../../gukModulesProvider';
import { AddressPairItem, type IAddressPairItemProps } from './addressPairItem';

jest.mock('../../member/', () => ({ MemberAvatar: () => <div data-testid="member-avatar-mock" /> }));

describe('<AddressPairItem /> component', () => {
    const createTestComponent = (props?: Partial<IAddressPairItemProps>) => {
        const completeProps = {
            position: 'first' as const,
            label: 'From',
            participant: { address: '0x1D03D98c0aac1f83860cec5156116FE68725642E' },
            // Optional, but setting addressUrl parameter to retrieve the link element through the getByRole utility
            addressUrl: 'https://etherscan.io/address/0xsomeaddress',
            ...props,
        };
        return (
            <GukModulesProvider>
                <AddressPairItem {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('renders the caption above the address', () => {
        render(createTestComponent({ label: 'Removed' }));

        expect(screen.getByText('Removed')).toBeInTheDocument();
    });

    it('links the address to the given URL', () => {
        render(createTestComponent({ position: 'second' }));

        expect(screen.getByRole('link')).toHaveAttribute('href', 'https://etherscan.io/address/0xsomeaddress');
    });

    it('uses the truncated address when nothing names it', () => {
        const participant = { address: '0x028F5Ca0b3A3A14e44AB8af660B53D1e428457e7' };
        render(createTestComponent({ participant }));

        expect(screen.getByText('0x028F…57e7')).toBeInTheDocument();
    });

    it('renders the name the address resolution service gives the participant over the address', () => {
        const participant = { address: '0x028F5Ca0b3A3A14e44AB8af660B53D1e428457e7' };
        const entries = new Map([
            [addressEntryKey(participant.address, 0), [{ label: 'vitalik.eth', source: 'ens' as const }]],
        ]);
        render(
            <AddressResolutionProvider entries={entries}>
                {createTestComponent({ participant })}
            </AddressResolutionProvider>,
        );

        const ensName = screen.getByText('vitalik.eth');
        expect(ensName).toBeInTheDocument();
        const truncatedAddress = screen.queryByText('0x02…57e7');
        expect(truncatedAddress).toBeNull();
    });

    it('does not create a link if addressUrl is undefined', () => {
        const addressUrl = undefined;
        render(createTestComponent({ addressUrl }));

        const possibleLinkElement = screen.queryByRole('link');
        expect(possibleLinkElement).toBeNull();
    });

    it('creates a link if addressUrl is defined', () => {
        const addressUrl = 'https://etherscan.io';
        render(createTestComponent({ addressUrl }));

        const possibleLinkElement = screen.getByRole('link');
        expect(possibleLinkElement).toHaveAttribute('href', addressUrl);
    });

    it('keeps address controls outside the card link', () => {
        render(createTestComponent());

        const link = screen.getByRole('link');
        const buttons = screen.getAllByRole('button');
        expect(buttons).toHaveLength(1);
        for (const button of buttons) {
            expect(link).not.toContainElement(button);
        }
    });
});
