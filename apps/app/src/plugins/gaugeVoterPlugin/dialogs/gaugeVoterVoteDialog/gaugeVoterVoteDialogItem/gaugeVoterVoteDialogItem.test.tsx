import {
    AddressResolutionProvider,
    addressEntryKey,
    GukModulesProvider,
} from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
    GaugeVoterVoteDialogItem,
    type IGaugeVoterVoteDialogItemProps,
} from './gaugeVoterVoteDialogItem';

describe('<GaugeVoterVoteDialogItem /> component', () => {
    const createTestComponent = (
        props?: Partial<IGaugeVoterVoteDialogItemProps>,
    ) => {
        const completeProps: IGaugeVoterVoteDialogItemProps = {
            gaugeAddress: '0x1234567890123456789012345678901234567890',
            gaugeName: 'Test Gauge',
            gaugeAvatar: null,
            weight: BigInt(100),
            displayShare: 33.33,
            totalVotingPower: 1000,
            tokenSymbol: 'TKN',
            onUpdateWeight: jest.fn(),
            onRemove: jest.fn(),
            ...props,
        };

        return (
            <GukModulesProvider>
                <GaugeVoterVoteDialogItem {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('renders the gauge name and its address', () => {
        render(createTestComponent({ gaugeName: 'My Gauge' }));
        expect(screen.getByText('My Gauge')).toBeInTheDocument();
        expect(screen.getByText('0x1234…7890')).toBeInTheDocument();
    });

    it('renders only the address of a gauge without a name', () => {
        render(createTestComponent({ gaugeName: null }));
        expect(screen.queryByText('Test Gauge')).not.toBeInTheDocument();
        expect(screen.getByText('0x1234…7890')).toBeInTheDocument();
    });

    describe('with the gauge in the address book', () => {
        // The address book knows the gauge by its name, so resolving its address would repeat that name.
        const renderWithGaugeName = (gaugeName: string | null) =>
            render(
                <AddressResolutionProvider
                    entries={
                        new Map([
                            [
                                addressEntryKey(
                                    '0x1234567890123456789012345678901234567890',
                                    0,
                                ),
                                [{ label: 'My Gauge', source: 'dao' as const }],
                            ],
                        ])
                    }
                >
                    {createTestComponent({ gaugeName })}
                </AddressResolutionProvider>,
            );

        it('shows a named gauge once, its short address under it', () => {
            renderWithGaugeName('My Gauge');

            expect(screen.getAllByText('My Gauge')).toHaveLength(1);
            expect(screen.getByText('0x1234…7890')).toBeInTheDocument();
        });

        it.each(['', '  '])(
            'shows a gauge named "%s" by its address, named by the address book',
            (gaugeName) => {
                renderWithGaugeName(gaugeName);

                expect(screen.getAllByText('My Gauge')).toHaveLength(1);
                expect(
                    screen.queryByText('0x1234…7890'),
                ).not.toBeInTheDocument();
            },
        );
    });

    it.each([
        { displayShare: 33.33, expected: '33.33%' },
        { displayShare: 50, expected: '50.00%' },
        { displayShare: 0, expected: '0.00%' },
        { displayShare: 100, expected: '100.00%' },
    ])(
        'renders the displayShare $displayShare as $expected',
        ({ displayShare, expected }) => {
            render(createTestComponent({ displayShare }));
            expect(screen.getByText(expected)).toBeInTheDocument();
        },
    );

    it('hides the share line when displayShare is null', () => {
        render(
            createTestComponent({
                weight: BigInt(0),
                displayShare: null,
            }),
        );
        expect(screen.queryByText(/%/)).not.toBeInTheDocument();
    });

    it('renders the weight as a string in the input via formatUnits at precision 2', () => {
        render(createTestComponent({ weight: BigInt(150) }));
        const input = screen.getByRole('textbox');
        expect(input).toHaveValue('1.5');
    });

    it('parses decimal input through parseUnits and forwards bigint to onUpdateWeight', async () => {
        const onUpdateWeight = jest.fn();
        render(
            createTestComponent({
                weight: BigInt(0),
                displayShare: 0,
                onUpdateWeight,
            }),
        );
        const input = screen.getByRole('textbox');
        await userEvent.clear(input);
        await userEvent.type(input, '0.5');

        expect(onUpdateWeight).toHaveBeenLastCalledWith(
            '0x1234567890123456789012345678901234567890',
            BigInt(50),
        );
    });

    it('calls onRemove with the gauge address when the close button is clicked', async () => {
        const onRemove = jest.fn();
        render(createTestComponent({ onRemove }));
        const closeButton = screen.getByRole('button', {
            name: 'Remove gauge',
        });
        await userEvent.click(closeButton);
        expect(onRemove).toHaveBeenCalledWith(
            '0x1234567890123456789012345678901234567890',
        );
    });
});
