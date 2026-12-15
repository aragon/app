import { render, screen } from '@testing-library/react';
import { zeroAddress } from 'viem';
import { Network } from '@/shared/api/daoService';
import { generateToken } from '../../testUtils';
import { AssetInputToken, type IAssetInputTokenProps } from './assetInputToken';

describe('<AssetInputToken /> component', () => {
    const createTestComponent = (props?: Partial<IAssetInputTokenProps>) => (
        <AssetInputToken {...props} />
    );

    it.each([
        [
            'an ERC-20 token',
            '0x6B175474E89094C44Da98b954EedeAC495271d0F',
            'DAI',
        ],
        ['the native token', zeroAddress, 'ETH'],
    ])(
        'names %s by its symbol as plain text, with no address and no popover',
        (_, address, symbol) => {
            render(
                createTestComponent({
                    token: generateToken({ address, symbol }),
                }),
            );

            expect(screen.getByText(symbol)).toBeInTheDocument();
            expect(screen.queryByText(/^0x/)).not.toBeInTheDocument();
            expect(document.querySelector('[data-address-trigger]')).toBeNull();
        },
    );

    it("names the native token with no symbol by its network's currency symbol", () => {
        render(
            createTestComponent({
                token: generateToken({
                    address: zeroAddress,
                    symbol: '',
                    network: Network.POLYGON_MAINNET,
                }),
            }),
        );

        expect(screen.getByText('POL')).toBeInTheDocument();
    });

    it('names an ERC-20 token with no symbol by its short address', () => {
        const address = '0x6B175474E89094C44Da98b954EedeAC495271d0F';
        render(
            createTestComponent({
                token: generateToken({ address, symbol: '' }),
            }),
        );

        expect(screen.getByText('0x6B17…1d0F')).toBeInTheDocument();
    });

    it('shows the hidden characters of a symbol, such as a bidi override', () => {
        render(
            createTestComponent({
                token: generateToken({
                    address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
                    symbol: 'USD\u202EC',
                }),
            }),
        );

        expect(screen.getByText('USD‹U+202E›C')).toBeInTheDocument();
    });

    it('asks to pick a token when none is picked', () => {
        render(createTestComponent());

        expect(
            screen.getByText(/assetInput.token.trigger/),
        ).toBeInTheDocument();
    });
});
